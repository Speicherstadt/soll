/*
 * Toggl Track's API reaches only 89 days back, and Soll refuses older ranges for it, but the Toggl
 * fixtures are fixed days in September 2026. For Playwright the stand-in and the test move them by
 * whole weeks so the first day lies within the last 89 days; weekdays and local times stay as they
 * are. Without imports, so the Playwright specs can load it directly.
 */

const ERSTER_TAG = "2026-09-01";
/** One day of slack below Toggl's 89, for a run that crosses midnight */
const RUECKBLICK_TAGE = 88;
const MS_PRO_TAG = 86_400_000;

const alsMs = (tag: string) => Date.parse(`${tag}T00:00:00Z`);

const plusTage = (tag: string, tage: number) =>
  new Date(alsMs(tag) + tage * MS_PRO_TAG).toISOString().slice(0, 10);

/** Today in Berlin as YYYY-MM-DD */
export const heuteInBerlin = (ms: number = Date.now()): string =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(ms);

/** Whole weeks the Toggl fixtures move forward on `heute` (0 while they are recent enough) */
export const togglVersatzTage = (heute: string): number => {
  const tage = (alsMs(plusTage(heute, -RUECKBLICK_TAGE)) - alsMs(ERSTER_TAG)) / MS_PRO_TAG;
  return tage <= 0 ? 0 : Math.ceil(tage / 7) * 7;
};

/** Moves every date YYYY-MM-DD in a Detailed report CSV (local dates) by `tage` */
export const csvVerschieben = (csv: string, tage: number): string =>
  csv.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (tag) => plusTage(tag, tage));
