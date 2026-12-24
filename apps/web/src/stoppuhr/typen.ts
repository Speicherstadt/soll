import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** The stopwatch's day (GET /api/v1/projektzeit/stoppuhr) */
export type StoppuhrTag = Daten<typeof ressourcen.stoppuhr>;

/** A booking of project time (S-602); `ende` is null while the stopwatch runs */
export type Buchung = StoppuhrTag["buchungen"][number];

/** Stamped working time of the day without a booking (#197) */
export type Luecke = NonNullable<StoppuhrTag["luecken"]>[number];

/** A note of an earlier booking of the person, with its order */
export type FruehereNotiz = Daten<typeof ressourcen.notizen>["notizen"][number];

/** What a booking is on: an order (none for internal time) and an activity */
export type Wahl = { projektId: string | null; taetigkeitId: string };
