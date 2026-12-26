import type { Tag } from "../kalender/tag.ts";

/**
 * A planned shift: instants in UTC milliseconds on whole minutes, `tag` the Berlin day it
 * begins on (CLAUDE.md, "Time"), `nutzerId` null while nobody is planned for it ("offen"). The plan
 * checks build a `PruefSchicht` from it, publishing releases it, a swap hands it to another person.
 */
export type PlanSchicht = {
  schichtId: string;
  standortId: string;
  tag: Tag;
  beginn: number;
  ende: number;
  pauseMinuten: number;
  rolle: string;
  nutzerId: string | null;
};

/**
 * A recurring need: `anzahl` people of a role at a site on a weekday (1 Monday to 7 Sunday, ISO
 * 8601), from `beginnMinute` to `endeMinute` on the Berlin clock; an end at or before the beginning
 * lies on the next day
 */
export type Bedarf = {
  bedarfId: string;
  standortId: string;
  rolle: string;
  wochentag: number;
  beginnMinute: number;
  endeMinute: number;
  anzahl: number;
};
