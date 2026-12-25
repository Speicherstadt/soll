import { and, isNull, lte } from "drizzle-orm";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { apiZugaenge, einladungen } from "../db/schema.ts";
import { type Schreiber, schreiben } from "../modules/audit/index.ts";
import { abgelaufeneAnmeldedatenLoeschen } from "./passwort.ts";

/*
 * What lets someone in goes once it has expired (#217; docs/loeschkonzept.md, classes K and Z).
 * Invitations and API tokens leave through the audit chain together with their stored contents; the
 * links stay and still say who made them and when. An accepted invitation stays: it is no longer a
 * way in but the record of how the person joined, and the Auskunft shows it.
 */

/** How many rows of each kind went */
export type Geloescht = {
  einladungen: number;
  apiZugaenge: number;
  sitzungen: number;
  bestaetigungen: number;
};

type InKette<Z> = {
  /** Expired by the same comparison as where the row is used (`einladungFinden`, `zugangFinden`) */
  faellig: () => Z[];
  loeschen: (s: Schreiber, zeile: Z) => void;
};

const abgelaufeneEinladungen = (db: Db, jetzt: number) => ({
  faellig: () =>
    db
      .select({ betriebId: einladungen.betriebId, einladungId: einladungen.einladungId })
      .from(einladungen)
      .where(and(isNull(einladungen.angenommenVon), lte(einladungen.gueltigBis, jetzt)))
      .all(),
  loeschen: (s: Schreiber, { einladungId }: { einladungId: string }) =>
    void s.aussondern("einladungen", { einladungId }),
});

/** A token without an expiry has none to pass: null is never `<=` */
const abgelaufeneZugaenge = (db: Db, jetzt: number) => ({
  faellig: () =>
    db
      .select({ betriebId: apiZugaenge.betriebId, zugangId: apiZugaenge.zugangId })
      .from(apiZugaenge)
      .where(lte(apiZugaenge.gueltigBis, jetzt))
      .all(),
  loeschen: (s: Schreiber, { zugangId }: { zugangId: string }) =>
    void s.aussondern("apiZugaenge", { zugangId }),
});

/**
 * Deletes everything that has expired by `jetzt`, in every business. Never throws: each kind and
 * each business is tried on its own, so one failure holds up nothing else and is tried again with
 * the next run. The log gets counts and the kind of an error, never its text, which may quote a row.
 */
export const abgelaufenesLoeschen = (
  db: Db,
  schreibDb: SchreibDb,
  jetzt: number,
  log: (zeile: string) => void,
): Geloescht => {
  const versuchen = <T>(sonst: T, arbeit: () => T): T => {
    try {
      return arbeit();
    } catch (fehler) {
      const { code, name } = fehler as { code?: unknown; name?: unknown };
      log(
        JSON.stringify({ msg: "abgelaufenes fehlgeschlagen", fehler: String(code ?? name ?? "") }),
      );
      return sonst;
    }
  };
  const inKette = <Z extends { betriebId: string }>({ faellig, loeschen }: InKette<Z>): number => {
    const betriebe = new Set(versuchen([], faellig).map(({ betriebId }) => betriebId));
    return [...betriebe].reduce(
      (summe, betriebId) =>
        summe +
        versuchen(0, () =>
          schreiben(schreibDb, { betriebId, akteur: "system", jetzt }, (s) => {
            // read again under the write lock: a row may have been accepted or revoked meanwhile
            const zeilen = faellig().filter((zeile) => zeile.betriebId === betriebId);
            for (const zeile of zeilen) loeschen(s, zeile);
            return zeilen.length;
          }),
        ),
      0,
    );
  };
  const geloescht = {
    einladungen: inKette(abgelaufeneEinladungen(db, jetzt)),
    apiZugaenge: inKette(abgelaufeneZugaenge(db, jetzt)),
    ...versuchen({ sitzungen: 0, bestaetigungen: 0 }, () =>
      abgelaufeneAnmeldedatenLoeschen(schreibDb, jetzt),
    ),
  };
  if (Object.values(geloescht).some((anzahl) => anzahl > 0))
    log(JSON.stringify({ msg: "abgelaufenes", ...geloescht }));
  return geloescht;
};
