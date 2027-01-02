import { betriebeMitModul, modulAktiv } from "../betrieb/index.ts";
import { abgleichen } from "./abgleich.ts";
import type { HabenDeps } from "./uebergabe.ts";

const ALLE_SECHS_STUNDEN = 6 * 60 * 60_000;

/**
 * The sync for every business with Projektzeit that switched it on, as the system. A business whose
 * run fails is logged, without names, and does not keep the others from theirs.
 */
export const abgleichLauf = async (
  deps: HabenDeps,
  jetzt: number,
  log: (zeile: string) => void,
): Promise<void> => {
  for (const betriebId of betriebeMitModul(deps.db, "projektzeit")) {
    try {
      const ergebnis = await abgleichen(deps, { betriebId, akteur: "system", jetzt }, async () =>
        modulAktiv(deps.db, betriebId, "projektzeit"),
      );
      if (ergebnis.ok || ergebnis.grund === "haben_fehlt" || ergebnis.grund === "abgleich_aus")
        continue;
      const grund = ergebnis.grund === "haben" ? ergebnis.fehler : ergebnis.grund;
      log(JSON.stringify({ msg: "haben abgleich nicht gelaufen", grund }));
    } catch (fehler) {
      log(JSON.stringify({ msg: "haben abgleich fehlgeschlagen", fehler: String(fehler) }));
    }
  }
};

/**
 * Runs `abgleichLauf` now and every six hours; a run still going when the next is due is not
 * doubled. Returns the function that stops it.
 */
export const abgleichSchleife = (
  deps: HabenDeps,
  jetzt: () => number,
  log: (zeile: string) => void,
  intervallMs = ALLE_SECHS_STUNDEN,
): (() => void) => {
  const stand = { laeuft: false };
  const lauf = async () => {
    if (stand.laeuft) return;
    stand.laeuft = true;
    await abgleichLauf(deps, jetzt(), log).catch((fehler) =>
      log(JSON.stringify({ msg: "haben abgleich fehlgeschlagen", fehler: String(fehler) })),
    );
    stand.laeuft = false;
  };
  const start = setTimeout(() => void lauf(), 0);
  const takt = setInterval(() => void lauf(), intervallMs);
  return () => {
    clearTimeout(start);
    clearInterval(takt);
  };
};
