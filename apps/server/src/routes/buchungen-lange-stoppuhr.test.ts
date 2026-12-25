import { describe, expect, it } from "vitest";
import { json, PZ } from "./projektzeit-testhilfen.ts";
import { stand, starten, stoppen, um, werkstatt } from "./stoppuhr-testhilfen.ts";

/** Sandra forgot her stopwatch on 18.11. at 8:00 and stopped it on the 19th at 9:00: 25 hours */
const vergessen = async () => {
  const w = await werkstatt();
  w.server.stelleUhr(um("08:00", "2026-11-18"));
  await starten(w.sandra, {
    projektId: w.projekt.projektId,
    taetigkeitId: w.montage.taetigkeitId,
  });
  w.server.stelleUhr(um("09:00", "2026-11-19"));
  await stoppen(w.sandra);
  const [buchung] = (await stand(w.sandra, "tag=2026-11-18")).buchungen as {
    buchungId: string;
    beginn: number;
    ende: number;
  }[];
  if (!buchung) throw new Error("no booking");
  const aendern = (body: Record<string, unknown>) =>
    w.sandra.anfrage(`${PZ}/buchungen/${buchung.buchungId}`, { method: "PATCH", body });
  return { buchung, aendern };
};

describe("a booking longer than 24 hours", () => {
  it("takes a note, alone or with the unchanged span the dialog sends along", async () => {
    const { buchung, aendern } = await vergessen();
    const allein = await aendern({ notiz: "vergessen" });
    expect(allein.status).toBe(200);
    expect((await json(allein)).notiz).toBe("vergessen");
    const { beginn, ende } = buchung;
    expect((await aendern({ beginn, ende, notiz: "bis Mittag" })).status).toBe(200);
  });

  it("still refuses a new span over 24 hours and takes a shorter one", async () => {
    const { buchung, aendern } = await vergessen();
    expect((await aendern({ ende: buchung.ende - 60_000 })).status).toBe(422);
    expect((await aendern({ ende: um("16:00", "2026-11-18") })).status).toBe(200);
  });
});
