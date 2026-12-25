import { and, asc, eq, inArray, like } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
import { auditGlieder, auditInhalte } from "../../db/schema.ts";
import type { TabellenName } from "../audit/index.ts";
import { FELDER, type Felder } from "./fassungsfelder.ts";
import { iso } from "./zeit.ts";

/*
 * What the audit chain still holds of the person's rows that were replaced or deleted since: the
 * other parts show each row as it is now, so without this part the copy would leave out what Soll
 * still stores (Art. 15 Abs. 3 DSGVO). A content belongs to the person by the person it names, not by
 * the row, so a shift that went to someone else gives only the versions that were the person's. What
 * the retention period removed (S-901) is gone here too, and no version says who wrote it.
 */

/** A stored content with the link that followed it on the same row; null while it is the current one */
type Stand = {
  seq: number;
  tabelle: keyof typeof FELDER;
  zeile: string;
  zeitpunkt: number;
  inhalt: string;
  danachSeq: number | null;
  danachZeitpunkt: number | null;
  danachAktion: string | null;
};

/** The columns that name whose row it is; schichttausche and einladungen have none called nutzerId */
const PERSONENFELDER = ["nutzerId", "angenommenVon", "anbieterId", "anNutzerId", "uebernehmerId"];

/** The links of one row in order, to find what followed a content */
const gliederVon = (db: Db, betriebId: string, tabelle: string, zeile: string) =>
  db
    .select({
      seq: auditGlieder.seq,
      zeitpunkt: auditGlieder.zeitpunkt,
      aktion: auditGlieder.aktion,
    })
    .from(auditGlieder)
    .where(
      and(
        eq(auditGlieder.betriebId, betriebId),
        eq(auditGlieder.tabelle, tabelle),
        eq(auditGlieder.zeile, zeile),
      ),
    )
    .orderBy(asc(auditGlieder.seq))
    .all();

const staendeVon = (db: Db, betriebId: string, nutzerId: string): Stand[] => {
  const nennt = (inhalt: string) => {
    const zeile = JSON.parse(inhalt) as Record<string, unknown>;
    return PERSONENFELDER.some((feld) => zeile[feld] === nutzerId);
  };
  const staende = db
    .select({
      seq: auditGlieder.seq,
      tabelle: auditGlieder.tabelle,
      zeile: auditGlieder.zeile,
      zeitpunkt: auditGlieder.zeitpunkt,
      inhalt: auditInhalte.inhalt,
    })
    .from(auditGlieder)
    .innerJoin(
      auditInhalte,
      and(
        eq(auditInhalte.betriebId, auditGlieder.betriebId),
        eq(auditInhalte.seq, auditGlieder.seq),
      ),
    )
    .where(
      and(
        eq(auditGlieder.betriebId, betriebId),
        inArray(auditGlieder.tabelle, Object.keys(FELDER)),
        // only narrows down: whose content it is, `nennt` decides by the column
        like(auditInhalte.inhalt, `%${nutzerId}%`),
      ),
    )
    .orderBy(asc(auditGlieder.seq))
    .all()
    .filter((stand) => nennt(stand.inhalt));
  const glieder = new Map<string, ReturnType<typeof gliederVon>>();
  return staende.map((stand) => {
    const schluessel = `${stand.tabelle} ${stand.zeile}`;
    const reihe = glieder.get(schluessel) ?? gliederVon(db, betriebId, stand.tabelle, stand.zeile);
    glieder.set(schluessel, reihe);
    const danach = reihe.find((glied) => glied.seq > stand.seq);
    return {
      ...stand,
      tabelle: stand.tabelle as Stand["tabelle"],
      danachSeq: danach?.seq ?? null,
      danachZeitpunkt: danach?.zeitpunkt ?? null,
      danachAktion: danach?.aktion ?? null,
    };
  });
};

/** The columns the copy may show, converted; a column the stored version did not have yet is left out */
const sichtbar = (tabelle: Stand["tabelle"], inhalt: string): Record<string, unknown> => {
  const zeile = JSON.parse(inhalt) as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(FELDER[tabelle] as Felder<TabellenName>).flatMap(([feld, lesen]) =>
      lesen === null || zeile[feld] === undefined
        ? []
        : [[feld, zeile[feld] === null ? null : lesen(zeile[feld])]],
    ),
  );
};

type Fassung = Stand & { inhaltText: string; sichtbarer: Record<string, unknown>; von: Stand };

/**
 * Follow-up versions that show the same are one: a card's read counter, a secret renewed or the last
 * use of a token would otherwise repeat the row over and over
 */
const zusammengefasst = (staende: readonly Stand[]): Fassung[] => {
  const offen = new Map<string, Fassung>();
  const fertig: Fassung[] = [];
  for (const stand of staende) {
    const schluessel = `${stand.tabelle} ${stand.zeile}`;
    const sichtbarer = sichtbar(stand.tabelle, stand.inhalt);
    const inhaltText = JSON.stringify(sichtbarer);
    const vorher = offen.get(schluessel);
    const gleich = vorher?.inhaltText === inhaltText && vorher.danachSeq === stand.seq;
    if (vorher && !gleich) fertig.push(vorher);
    offen.set(schluessel, {
      ...stand,
      inhaltText,
      sichtbarer,
      von: gleich ? vorher.von : stand,
    });
  }
  return [...fertig, ...offen.values()].sort((a, b) => a.von.seq - b.von.seq);
};

export const fassungsteil = (db: Db, betriebId: string, nutzerId: string) => ({
  fruehereFassungen: zusammengefasst(staendeVon(db, betriebId, nutzerId)).flatMap((f) =>
    f.danachZeitpunkt === null
      ? []
      : [
          {
            nr: f.von.seq,
            tabelle: f.tabelle,
            gueltigVon: iso(f.von.zeitpunkt),
            gueltigBis: iso(f.danachZeitpunkt),
            geloescht: f.danachAktion === "loeschen",
            inhalt: f.sichtbarer,
          },
        ],
  ),
});
