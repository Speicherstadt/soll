import { KLEINSTE_RUHEPAUSE, type Pause, type Stueck } from "../arbeitstag/schichten.ts";
import type { PruefSchicht } from "./typen.ts";

const MINUTE = 60_000;

/** The whole minutes a break lasted, seconds cut off, before work was rounded up into it */
export const gedauert = (pause: Pause): number => pause.dauerte ?? pause.minuten;

/**
 * The Ruhepausen the checks of § 4 ArbZG and § 11 JArbSchG count: every break that really lasted
 * 15 minutes, also one the rounding made shorter. Its minutes stay working time, in the employee's
 * favour, but nobody is told of a break missing that was taken.
 */
export const ruhepausenVon = (schicht: PruefSchicht): Pause[] =>
  schicht.pausen.filter((pause) => gedauert(pause) >= KLEINSTE_RUHEPAUSE);

/** The work between those Ruhepausen: a block is cut at one that counts as working time too */
export const bloeckeVon = (schicht: PruefSchicht): Stueck[] => {
  const schnitte = ruhepausenVon(schicht).filter((pause) => !pause.ruhepause);
  return schicht.bloecke.flatMap((block) => {
    const innen = schnitte.filter((p) => p.beginn >= block.beginn && p.ende <= block.ende);
    const beginne = [block.beginn, ...innen.map((pause) => pause.ende)];
    const enden = [...innen.map((pause) => pause.beginn), block.ende];
    return beginne.map((beginn, i) => {
      const ende = enden[i] as number;
      return { beginn, ende, minuten: (ende - beginn) / MINUTE };
    });
  });
};

/**
 * The work that decides how much break is owed: without the breaks the rounding turned into working
 * time, or a break taken would raise the very break it is measured against
 */
export const arbeitOhnePausen = (schicht: PruefSchicht): number =>
  ruhepausenVon(schicht)
    .filter((pause) => !pause.ruhepause)
    .reduce((minuten, pause) => minuten - pause.minuten, schicht.arbeitsMinuten);
