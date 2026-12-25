import {
  type ArtZuordnung,
  artenAus,
  artVorschlag,
  type ImportDaten,
  type ImportSaldo,
  kandidatVorschlag,
  type LeseFehler,
  personenAus,
  personVorschlag,
  type Quelle,
  type Spaltenwahl,
  zeitProjekteAus,
  zeitTaetigkeitenAus,
} from "@soll/import";
import { sha256Of } from "@speicherstadt/gobd-kern/dateispeicher";
import type { Db } from "../../db/oeffnen.ts";
import { modulAktiv } from "../betrieb/index.ts";
import {
  type BuchbaresProjekt,
  type BuchbareTaetigkeit,
  buchbar,
  kundenLesen,
  projekteLesen,
  taetigkeitenLesen,
} from "../projektzeit/index.ts";
import { standorteLesen } from "../standorte/index.ts";
import { type Vorschaubefund, vorschauBefunde } from "./befunde.ts";
import { dateiLesen } from "./datei.ts";
import { ARTEN, type Art } from "./plan-typen.ts";
import { buchendeMitglieder, erfassteMitglieder } from "./stand.ts";
import { MAX_LISTE } from "./uebernahme.ts";

/*
 * The preview of an import (BAULISTE.md S-701): what the reader found in the file, the lines it could
 * not read, what the mapping needs (persons, kinds, customers, orders, activities, columns) with Soll's proposal,
 * and the findings of the rules on the file's times. Nothing is written.
 */

export type Vorschau = {
  datei: { name: string; sha256: string; bytes: number };
  felder: readonly string[];
  kopf: string[];
  spalten: Record<string, string | null>;
  anzahl: Record<Art, number>;
  lesefehler: { anzahl: number; liste: LeseFehler[] };
  personen: { person: string; datensaetze: number; vorschlag: string | null }[];
  mitglieder: { nutzerId: string; name: string }[];
  arten: { art: string; datensaetze: number; vorschlag: ArtZuordnung }[];
  kunden: { externalId: string; name: string; nummer: string }[];
  projekte: { externalId: string; name: string; nummer: string; kunde: string }[];
  vorhandeneKunden: { kundeId: string; name: string }[];
  vorhandeneProjekte: { projektId: string; name: string; kundeId: string }[];
  taetigkeiten: { externalId: string; name: string }[];
  /** the business's own activities, not the four fixed ones (they have no name of their own) */
  vorhandeneTaetigkeiten: { taetigkeitId: string; name: string }[];
  module: { arbeitszeit: boolean; projektzeit: boolean; dienstplan: boolean };
  /** the sites of the business, one of which the planned shifts of a shift planner go to (S-706) */
  standorte: { standortId: string; name: string }[];
  befunde: { anzahl: number; liste: Vorschaubefund[] };
  /** the balances on a cut-off date of the file, as the owner checks them before the takeover (S-708) */
  salden: { anzahl: number; liste: Omit<ImportSaldo, "externalId">[] };
  /** the projects and activities the times name, with Soll's proposal, and what may be booked */
  buchung: {
    projekte: Wertvorschlag[];
    taetigkeiten: Wertvorschlag[];
    buchbareProjekte: BuchbaresProjekt[];
    buchbareTaetigkeiten: BuchbareTaetigkeit[];
  };
};

type Wertvorschlag = { wert: string; datensaetze: number; vorschlag: string | null };

/** The projects and activities of a spreadsheet's times, proposed by name or number (S-702) */
const buchungVon = (db: Db, betriebId: string, daten: ImportDaten): Vorschau["buchung"] => {
  const moeglich = buchbar(db, betriebId);
  const projekte = moeglich.projekte.map((p) => ({ id: p.projektId, woerter: [p.name, p.nummer] }));
  // a fixed activity has no name of its own; its id is its German name ("fahrt")
  const taetigkeiten = moeglich.taetigkeiten.map((t) => ({
    id: t.taetigkeitId,
    woerter: [t.fest ? t.taetigkeitId : t.name],
  }));
  return {
    projekte: zeitProjekteAus(daten).map(({ wert, datensaetze }) => ({
      wert,
      datensaetze,
      vorschlag: kandidatVorschlag(wert, projekte),
    })),
    taetigkeiten: zeitTaetigkeitenAus(daten).map(({ wert, datensaetze }) => ({
      wert,
      datensaetze,
      vorschlag: kandidatVorschlag(wert, taetigkeiten),
    })),
    buchbareProjekte: moeglich.projekte,
    buchbareTaetigkeiten: moeglich.taetigkeiten,
  };
};

export const vorschau = (
  db: Db,
  betriebId: string,
  eingabe: { quelle: Quelle; datei: { name: string; bytes: Uint8Array }; spalten: Spaltenwahl },
  jetzt: number,
): Vorschau => {
  const gelesen = dateiLesen(eingabe.quelle, eingabe.datei.bytes, eingabe.spalten);
  const { daten } = gelesen;
  // external staff only book project time, so they are offered for a file with bookings
  const waehlbar = daten.buchungen.length > 0 ? buchendeMitglieder : erfassteMitglieder;
  const mitglieder = waehlbar(db, betriebId).map(({ nutzerId, name }) => ({
    nutzerId,
    name,
  }));
  const befunde = vorschauBefunde(daten.zeiten, jetzt);
  return {
    datei: {
      name: eingabe.datei.name,
      sha256: sha256Of(eingabe.datei.bytes),
      bytes: eingabe.datei.bytes.length,
    },
    felder: eingabe.quelle.felder,
    kopf: gelesen.kopf,
    spalten: gelesen.spalten,
    anzahl: Object.fromEntries(ARTEN.map((art) => [art, daten[art].length])) as Record<Art, number>,
    lesefehler: { anzahl: gelesen.fehler.length, liste: gelesen.fehler.slice(0, MAX_LISTE) },
    personen: personenAus(daten).map((p) => ({
      ...p,
      vorschlag: personVorschlag(p.person, mitglieder),
    })),
    mitglieder,
    arten: artenAus(daten).map((a) => ({ ...a, vorschlag: artVorschlag(a.art) })),
    kunden: daten.kunden.map(({ externalId, name, nummer }) => ({ externalId, name, nummer })),
    projekte: daten.projekte.map(({ externalId, name, nummer, kunde }) => ({
      externalId,
      name,
      nummer,
      kunde,
    })),
    vorhandeneKunden: kundenLesen(db, betriebId).map(({ kundeId, name }) => ({ kundeId, name })),
    vorhandeneProjekte: projekteLesen(db, betriebId).map(({ projektId, name, kundeId }) => ({
      projektId,
      name,
      kundeId,
    })),
    taetigkeiten: daten.taetigkeiten.map(({ externalId, name }) => ({ externalId, name })),
    vorhandeneTaetigkeiten: taetigkeitenLesen(db, betriebId).flatMap((t) =>
      t.fest ? [] : [{ taetigkeitId: t.taetigkeitId, name: t.name }],
    ),
    module: {
      arbeitszeit: modulAktiv(db, betriebId, "arbeitszeit"),
      projektzeit: modulAktiv(db, betriebId, "projektzeit"),
      dienstplan: modulAktiv(db, betriebId, "dienstplan"),
    },
    standorte: standorteLesen(db, betriebId).map(({ standortId, name }) => ({ standortId, name })),
    befunde: { anzahl: befunde.length, liste: befunde.slice(0, MAX_LISTE) },
    salden: {
      anzahl: daten.salden.length,
      liste: daten.salden.slice(0, MAX_LISTE).map(({ externalId: _, ...saldo }) => saldo),
    },
    buchung: buchungVon(db, betriebId, daten),
  };
};
