import { type Stempelung, zeitpunktInBerlin } from "@soll/arbeitszeit";
import { expect, it } from "vitest";
import { ALLE_WUENSCHE, faelligeErinnerungen, REGELN_VORGABE } from "./faellig.ts";

const um = (h: number, m = 0) => zeitpunktInBerlin("2026-11-18", h * 60 + m);
const st = (art: Stempelung["art"], zeitpunkt: number): Stempelung => ({ art, zeitpunkt });

it("reminds of the break 120 minutes ahead also when the eight hours come first", () => {
  // nine hours of work at 17:30, 45 minutes owed, 30 taken: due from 15:30 on
  const stempelungen = [
    st("kommen", um(8)),
    st("pause_beginn", um(12)),
    st("pause_ende", um(12, 30)),
  ];
  const art = (jetzt: number) =>
    faelligeErinnerungen({
      jetzt,
      regeln: { ...REGELN_VORGABE, pauseVorlauf: 120 },
      personen: [{ nutzerId: "lea", wuensche: ALLE_WUENSCHE, stempelungen, vormonat: () => null }],
      erinnert: new Set(),
    }).map((e) => e.art);
  expect(art(um(15, 40))).toEqual(["pause"]);
});
