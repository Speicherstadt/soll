import { sql } from "drizzle-orm";
import type { Db } from "../../db/oeffnen.ts";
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

const staendeVon = (db: Db, betriebId: string, nutzerId: string): Stand[] => {
  const personen = sql.join(
    PERSONENFELDER.map((feld) => sql`json_extract(i.inhalt, ${`$.${feld}`})`),
    sql`, `,
  );
  const tabellen = sql.join(
    Object.keys(FELDER).map((name) => sql`${name}`),
    sql`, `,
  );
  return db.all<Stand>(sql`
    SELECT g.seq, g.tabelle, g.zeile, g.zeitpunkt, i.inhalt,
      n.seq AS danachSeq, n.zeitpunkt AS danachZeitpunkt, n.aktion AS danachAktion
    FROM audit_glieder g
    JOIN audit_inhalte i ON i.betrieb_id = g.betrieb_id AND i.seq = g.seq
    LEFT JOIN audit_glieder n ON n.betrieb_id = g.betrieb_id AND n.seq = (
      SELECT min(x.seq) FROM audit_glieder x
      WHERE x.betrieb_id = g.betrieb_id AND x.tabelle = g.tabelle AND x.zeile = g.zeile
        AND x.seq > g.seq)
    WHERE g.betrieb_id = ${betriebId} AND g.tabelle IN (${tabellen})
      AND ${nutzerId} IN (${personen})
    ORDER BY g.seq`);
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
