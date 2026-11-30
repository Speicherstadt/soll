import { beginnInBerlin, plusTage, type Tag, tageZwischen, tagInBerlin } from "@soll/arbeitszeit";
import { zeitpunktText } from "../werte.ts";

/*
 * The fixtures' week (from 2026-09-01) moved near today, for what runs on the real clock: Toggl's
 * API reaches 89 days back (apps/server/src/routes/importe-abruf.ts), so the Playwright stand-in and
 * the CSV export the same test uploads move by the same whole days. Not for the readers' tests,
 * which set their clock.
 */

const ERSTER_TAG: Tag = "2026-09-01";
const VIER_WOCHEN = 28;

/**
 * Days that move the fixtures' week to one to five weeks before `heute`. Whole steps of four weeks:
 * the weekdays stay (no entry lands on a Sunday with a clock change), and the stand-in and the test
 * get the same answer unless a step falls between their two questions.
 */
export const tageBisVor = (heute: Tag): number =>
  Math.floor((tageZwischen(ERSTER_TAG, heute) - 7) / VIER_WOCHEN) * VIER_WOCHEN;

/** An instant moved by whole days to the same time of day in Berlin, as Toggl writes it */
const zeitpunktVerschoben = (iso: string, tage: number): string => {
  const ms = Date.parse(iso);
  const tag = tagInBerlin(ms);
  const ziel = beginnInBerlin(plusTage(tag, tage)) + ms - beginnInBerlin(tag);
  return zeitpunktText(ziel).replace("Z", "+00:00");
};

/** Toggl's time entries moved by whole days; a running one keeps its negative start as duration */
export const togglEintraegeVerschoben = <E extends Record<string, unknown>>(
  eintraege: readonly E[],
  tage: number,
): E[] =>
  eintraege.map((eintrag) => {
    const neu: Record<string, unknown> = { ...eintrag };
    for (const feld of ["start", "stop", "at"]) {
      const wert = neu[feld];
      if (typeof wert === "string") neu[feld] = zeitpunktVerschoben(wert, tage);
    }
    if (neu.stop === null && typeof neu.start === "string")
      neu.duration = -Date.parse(neu.start) / 1000;
    return neu as E;
  });

/** A CSV export with every date written as YYYY-MM-DD moved by whole days; the times of day stay */
export const csvVerschoben = (text: string, tage: number): string =>
  text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (tag) => plusTage(tag, tage));
