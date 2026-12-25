import { ersterTag, istTag, letzterTag, type Monat } from "@soll/arbeitszeit";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** The evaluation of project time as /api/v1/projektzeit/auswertung returns it (#140) */
export type Auswertung = Daten<typeof ressourcen.auswertung>;
export type AuswertungBuchung = Auswertung["buchungen"][number];
export type Stand = AuswertungBuchung["stand"];

export const STAENDE: readonly Stand[] = ["offen", "im_nachweis", "abgerechnet"];

/** The evaluation's part of the address of /projekte */
export type AuswertungSuche = {
  von?: string | undefined;
  bis?: string | undefined;
  kunde?: string | undefined;
  auftrag?: string | undefined;
  taetigkeit?: string | undefined;
  person?: string | undefined;
  stand?: Stand | undefined;
};

type Summen = { minuten: number; cent: number; ohneSatz: boolean };

/** Billable is what is on an order with a billable activity, internal all else (docs, "Auslastung") */
export const abrechenbar = (b: AuswertungBuchung): boolean =>
  b.auftrag !== null && b.taetigkeit.abrechenbar;

/** Whether a billable booking has no rate (nicht hinterlegt): its group's amount is incomplete */
export const ohneSatz = (buchungen: readonly AuswertungBuchung[]): boolean =>
  buchungen.some((b) => abrechenbar(b) && b.cent === null);

export type AuftragGruppe = Summen & {
  schluessel: string;
  auftrag: AuswertungBuchung["auftrag"];
  buchungen: AuswertungBuchung[];
};

export type KundeGruppe = Summen & {
  schluessel: string;
  kunde: AuswertungBuchung["kunde"];
  auftraege: AuftragGruppe[];
};

const summen = (buchungen: readonly AuswertungBuchung[]): Summen => ({
  minuten: buchungen.reduce((s, b) => s + b.minuten, 0),
  cent: buchungen.reduce((s, b) => s + (b.cent ?? 0), 0),
  ohneSatz: ohneSatz(buchungen),
});

/** The rows by a key, the groups in the order of their first row */
export const nach = <T>(
  zeilen: readonly T[],
  schluessel: (zeile: T) => string,
): [string, T[]][] => {
  const gruppen = new Map<string, T[]>();
  for (const zeile of zeilen)
    gruppen.set(schluessel(zeile), [...(gruppen.get(schluessel(zeile)) ?? []), zeile]);
  return [...gruppen];
};

/** By name, what has none (bookings without order) last */
const nachName = (a: { name: string } | null, b: { name: string } | null) =>
  a === null ? (b === null ? 0 : 1) : b === null ? -1 : a.name.localeCompare(b.name);

/**
 * The bookings grouped customer → order → booking, each group with its hours and amount; bookings
 * stay in time order within their order
 */
export const gruppieren = (buchungen: readonly AuswertungBuchung[]): KundeGruppe[] =>
  nach(buchungen, (b) => b.kunde?.kundeId ?? "")
    .map(([schluessel, zeilen]) => ({
      schluessel,
      kunde: zeilen[0]?.kunde ?? null,
      ...summen(zeilen),
      auftraege: nach(zeilen, (b) => b.auftrag?.projektId ?? "")
        .map(([id, eigene]) => ({
          schluessel: id,
          auftrag: eigene[0]?.auftrag ?? null,
          ...summen(eigene),
          buchungen: eigene,
        }))
        .sort((a, b) => nachName(a.auftrag, b.auftrag)),
    }))
    .sort((a, b) => nachName(a.kunde, b.kunde));

/**
 * Hours and amount per person, by name: shown only while the business has switched on the
 * evaluation per person (BetrVG § 87, docs/projektzeit.md "Je Person")
 */
export const jePerson = (buchungen: readonly AuswertungBuchung[]) =>
  nach(buchungen, (b) => b.person.nutzerId)
    .map(([nutzerId, eigene]) => ({
      nutzerId,
      name: eigene[0]?.person.name ?? "",
      ...summen(eigene),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

const FILTER = ["kunde", "auftrag", "taetigkeit", "person", "stand"] as const;

/** The address without its filters, the span kept; null when no filter is set */
export const zuruecksetzen = (suche: AuswertungSuche): AuswertungSuche | null =>
  FILTER.some((f) => suche[f] !== undefined)
    ? { ...suche, ...Object.fromEntries(FILTER.map((f) => [f, undefined])) }
    : null;

export const monatsSpanne = (monat: Monat) => ({ von: ersterTag(monat), bis: letzterTag(monat) });

/** Changes what the address names; a function gets what the router is at */
export type SetzeSuche = (
  teil: AuswertungSuche | ((alt: AuswertungSuche) => AuswertungSuche),
) => void;

/** The span in the address if it names both days, else the month of today */
export const spanneVon = (suche: AuswertungSuche, heute: string) =>
  suche.von && suche.bis && istTag(suche.von) && istTag(suche.bis)
    ? { von: suche.von, bis: suche.bis }
    : monatsSpanne(heute.slice(0, 7));

/** The query of the address; a person only where the caller may filter by one */
export const abfrageAus = (suche: AuswertungSuche, heute: string, mitPerson: boolean) => ({
  ...spanneVon(suche, heute),
  kundeId: suche.kunde,
  projektId: suche.auftrag,
  taetigkeitId: suche.taetigkeit,
  nutzerId: mitPerson ? suche.person : undefined,
  stand: suche.stand,
});

/** The query as the text after "?", only what is set: the same selection, the same file */
export const frageText = (abfrage: ReturnType<typeof abfrageAus>): string =>
  new URLSearchParams(
    Object.entries(abfrage).filter((eintrag): eintrag is [string, string] => Boolean(eintrag[1])),
  ).toString();
