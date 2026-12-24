import { buchungsMinuten } from "@soll/arbeitszeit";
import type { Daten, ressourcen } from "../abfragen/schluessel.ts";
import { type DemoZustand, heuteTag, mitUhr } from "./demoDaten.ts";

/**
 * The stopwatch's day in the demo: the bookings of the day asked for, the running one among them.
 * Only today has gaps, and without the module Arbeitszeit nothing is stamped.
 */
export const demoStoppuhr = (
  { stoppuhr, betrieb }: DemoZustand,
  query: URLSearchParams,
): Daten<(typeof ressourcen)["stoppuhr"]> => {
  const jetzt = Date.now();
  const heute = heuteTag();
  const laufend = stoppuhr.laufend && {
    ...stoppuhr.laufend,
    minuten: buchungsMinuten(stoppuhr.laufend.beginn, null, jetzt),
  };
  const tag = query.get("tag") ?? laufend?.tag ?? heute;
  const buchungen = [...stoppuhr.buchungen, ...(laufend ? [laufend] : [])]
    .filter((buchung) => buchung.tag === tag)
    .sort((a, b) => a.beginn - b.beginn);
  const gebuchtMinuten = buchungen.reduce((summe, buchung) => summe + buchung.minuten, 0);
  const luecken =
    tag === heute
      ? [
          { beginn: mitUhr(7, 3), ende: mitUhr(7, 15), minuten: 12 },
          { beginn: mitUhr(9, 45), ende: mitUhr(10, 43), minuten: 58 },
        ]
      : [];
  return {
    nutzerId: "jonas",
    tag,
    jetzt,
    laufend,
    buchungen,
    gebuchtMinuten,
    gestempeltMinuten: betrieb.module.arbeitszeit ? (tag === heute ? 220 : gebuchtMinuten) : null,
    hinweis: null,
    luecken: betrieb.module.arbeitszeit ? luecken : null,
    zuletzt: [{ projektId: "p1", taetigkeitId: "t2" }],
  };
};
