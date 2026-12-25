import {
  betragCent,
  ersterTag,
  gebuchtImMonat,
  letzterTag,
  monatVon,
  plusTage,
  type Tag,
} from "@soll/arbeitszeit";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";
import type { Buchung } from "../stoppuhr/typen.ts";
import { heuteTag } from "./demoDaten.ts";

type R = typeof ressourcen;
type Antwort = Daten<R["auswertung"]>;
type Zeile = Antwort["buchungen"][number];

const KUNDEN = {
  k1: { kundeId: "k1", name: "Elbhof Wohnungsbau", nummer: "K-1001" },
  k2: { kundeId: "k2", name: "Familie Petersen", nummer: "K-1002" },
  k3: { kundeId: "k3", name: "Hotel Speicherblick", nummer: "K-1003" },
};
const AUFTRAEGE = {
  p1: { projektId: "p1", name: "Elbhof, 3. OG", nummer: "" },
  p2: { projektId: "p2", name: "Heizungstausch Petersen", nummer: "" },
  p3: { projektId: "p3", name: "Wartung Speicherblick", nummer: "" },
};
const FAHRT = { taetigkeitId: "fahrt", name: "Fahrt", abrechenbar: false };
const MONTAGE = { taetigkeitId: "t2", name: "Montage", abrechenbar: true };
const WARTUNG = { taetigkeitId: "t3", name: "Wartung", abrechenbar: true };

// shortcut: wall times as winter time (+01:00); a demo booking in summer shows an hour off
const um = (tag: Tag, von: string, bis: string) => {
  const beginn = Date.parse(`${tag}T${von}:00+01:00`);
  const ende = Date.parse(`${tag}T${bis}:00+01:00`);
  return { tag, beginn, ende, minuten: (ende - beginn) / 60_000 };
};

const mitGeld = (zeile: Omit<Zeile, "cent">): Zeile => ({
  ...zeile,
  cent:
    zeile.centProStunde === null || zeile.centProStunde === undefined
      ? null
      : betragCent(zeile.minuten, zeile.centProStunde),
});

/** The others' last three working days: open, in a report and billed, with rates for Montage and Wartung */
const andere = (): Zeile[] => {
  const tag = (zurueck: number) => plusTage(heuteTag() as Tag, -zurueck);
  const person = (nutzerId: string, name: string) => ({ nutzerId, name });
  return [
    {
      buchungId: "a1",
      ...um(tag(3), "13:00", "15:00"),
      notiz: "Rohinstallation 2. OG",
      person: person("sandra", "Sandra Kowalski"),
      kunde: KUNDEN.k3,
      auftrag: AUFTRAEGE.p3,
      taetigkeit: WARTUNG,
      stand: "abgerechnet" as const,
      centProStunde: 6_500,
    },
    {
      buchungId: "a2",
      ...um(tag(2), "08:00", "12:00"),
      notiz: "",
      person: person("max", "Max Petersen"),
      kunde: KUNDEN.k2,
      auftrag: AUFTRAEGE.p2,
      taetigkeit: MONTAGE,
      stand: "im_nachweis" as const,
      centProStunde: 6_000,
    },
    {
      buchungId: "a4",
      ...um(tag(1), "11:30", "12:00"),
      notiz: "",
      person: person("sandra", "Sandra Kowalski"),
      kunde: KUNDEN.k1,
      auftrag: AUFTRAEGE.p1,
      taetigkeit: FAHRT,
      stand: "offen" as const,
      centProStunde: null,
    },
  ].map(mitGeld);
};

const AUFTRAG_KUNDE: Record<string, Pick<Zeile, "auftrag" | "kunde">> = {
  p1: { auftrag: AUFTRAEGE.p1, kunde: KUNDEN.k1 },
  p2: { auftrag: AUFTRAEGE.p2, kunde: KUNDEN.k2 },
  p3: { auftrag: AUFTRAEGE.p3, kunde: KUNDEN.k3 },
};
const TAETIGKEITEN = [FAHRT, MONTAGE, WARTUNG];

/** What Jonas booked with the stopwatch, as the evaluation shows it */
const eigeneZeile = (buchung: Buchung): Zeile => {
  const taetigkeit = TAETIGKEITEN.find((t) => t.taetigkeitId === buchung.taetigkeitId) ?? FAHRT;
  return mitGeld({
    ...(AUFTRAG_KUNDE[buchung.projektId ?? ""] ?? { auftrag: null, kunde: null }),
    buchungId: buchung.buchungId,
    tag: buchung.tag,
    beginn: buchung.beginn,
    ende: buchung.ende ?? buchung.beginn,
    minuten: buchung.minuten,
    notiz: buchung.notiz,
    person: { nutzerId: "jonas", name: "Jonas Weber" },
    taetigkeit,
    stand: "offen",
    centProStunde: taetigkeit.abrechenbar ? (taetigkeit === WARTUNG ? 6_500 : 6_000) : null,
  });
};

/** The evaluation of project time in the demo (#140), filtered as the server filters */
export const demoAuswertung = (query: URLSearchParams, eigene: readonly Buchung[]): Antwort => {
  const frage = Object.fromEntries(query);
  const von = frage.von ?? heuteTag();
  const bis = frage.bis ?? heuteTag();
  const passt = (wert: string | undefined, name: string) =>
    !query.get(name) || wert === query.get(name);
  const zeilen = [...andere(), ...eigene.map(eigeneZeile)].filter(
    (b) =>
      b.tag >= von &&
      b.tag <= bis &&
      passt(b.kunde?.kundeId, "kundeId") &&
      passt(b.auftrag?.projektId, "projektId") &&
      passt(b.taetigkeit.taetigkeitId, "taetigkeitId") &&
      passt(b.person.nutzerId, "nutzerId") &&
      passt(b.stand, "stand"),
  );
  zeilen.sort((a, b) => a.beginn - b.beginn);
  const cent = (liste: Zeile[]) => liste.reduce((summe, b) => summe + (b.cent ?? 0), 0);
  return {
    von,
    bis,
    buchungen: zeilen,
    summe: {
      minuten: zeilen.reduce((summe, b) => summe + b.minuten, 0),
      cent: cent(zeilen),
      offenCent: cent(zeilen.filter((b) => b.stand !== "abgerechnet")),
    },
  };
};

/** Jonas's own booked month (#146), once the visitor switches Arbeitszeit off in the demo */
export const demoGebucht = (
  query: URLSearchParams,
  eigene: readonly Buchung[],
): Daten<R["auslastungGebucht"]> => {
  const monat = query.get("monat") ?? monatVon(heuteTag());
  const frage = new URLSearchParams({
    von: ersterTag(monat),
    bis: letzterTag(monat),
    nutzerId: "jonas",
  });
  const buchungen = demoAuswertung(frage, eigene).buchungen.map((b) => ({
    ...b,
    nutzerId: b.person.nutzerId,
    abrechenbar: b.auftrag !== null && b.taetigkeit.abrechenbar,
  }));
  return { monat, eigene: gebuchtImMonat({ monat, jetzt: Date.now(), buchungen }) };
};
