import type { Db } from "../../db/oeffnen.ts";
import type { Kontext, Schreiber } from "../audit/index.ts";
import { archivWert } from "./ergebnis.ts";
import { type Kunde, kundenLesen } from "./kunden.ts";

/** A customer as the leading source has it */
export type Vorbild = { externId: string; name: string; nummer: string; archiviert: boolean };

const gleich = (name: string) => name.trim().toLocaleLowerCase("de");

/**
 * The customer not linked with an entry of `quelle` that has the same number or name: probably the
 * same one, so it is shown to be linked instead of created a second time. `bekannt` are the ids
 * `quelle` lists: a link to another one leads nowhere, as after the customer was entered there again
 */
export const moeglicherDoppelter = (
  kunden: readonly Kunde[],
  quelle: string,
  bekannt: ReadonlySet<string>,
  { name, nummer }: Pick<Vorbild, "name" | "nummer">,
): Kunde | undefined =>
  kunden.find(
    (k) =>
      (k.externQuelle !== quelle || k.externId === null || !bekannt.has(k.externId)) &&
      ((nummer !== "" && k.nummer === nummer) || gleich(k.name) === gleich(name)),
  );

/**
 * Brings the customers in line with `quelle`, inside one write: a linked one takes over name,
 * number and archive, a new one is created unless it may be a double. Nothing is removed, and a
 * customer the source does not list stays as it is. Returns how many customers it created.
 */
export const kundenSpiegeln = (
  db: Db,
  s: Schreiber,
  kontext: Kontext,
  quelle: string,
  vorbilder: readonly Vorbild[],
): number => {
  const kunden = kundenLesen(db, kontext.betriebId);
  const verbunden = new Map(
    kunden.flatMap((k) =>
      k.externQuelle === quelle && k.externId !== null ? [[k.externId, k] as const] : [],
    ),
  );
  const bekannt = new Set(vorbilder.map((v) => v.externId));
  const neu: string[] = [];
  // by id: a list that moved between two pages may name a row twice
  for (const vorbild of new Map(vorbilder.map((v) => [v.externId, v])).values()) {
    const { externId, name, archiviert } = vorbild;
    const kunde = verbunden.get(externId);
    // a source without a number does not take the one entered here
    const nummer = vorbild.nummer || (kunde?.nummer ?? "");
    if (kunde) {
      const umarchiviert = (kunde.archiviertAm !== null) !== archiviert;
      if (kunde.name !== name || kunde.nummer !== nummer || umarchiviert)
        s.aendern(
          "kunden",
          { kundeId: kunde.kundeId },
          { name, nummer, ...archivWert(umarchiviert ? archiviert : undefined, kontext.jetzt) },
        );
    } else if (!archiviert && !moeglicherDoppelter(kunden, quelle, bekannt, vorbild)) {
      neu.push(externId);
      s.einfuegen("kunden", {
        betriebId: kontext.betriebId,
        kundeId: crypto.randomUUID(),
        name,
        nummer,
        externQuelle: quelle,
        externId,
        angelegtAm: kontext.jetzt,
      });
    }
  }
  return neu.length;
};
