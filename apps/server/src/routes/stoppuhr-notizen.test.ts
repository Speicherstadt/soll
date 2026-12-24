import { describe, expect, it } from "vitest";
import { json, mitProjektzeit, PZ } from "./projektzeit-testhilfen.ts";
import { buchen, type Person, um, werkstatt } from "./stoppuhr-testhilfen.ts";

const notizen = async (person: Person, frage = "") =>
  json(await person.anfrage(`${PZ}/stoppuhr/notizen${frage}`));

/** Books an hour from `stunde` on, internal time unless an order is named */
const mitNotiz = (person: Person, stunde: string, notiz: string, projektId: string | null = null) =>
  buchen(person, {
    projektId,
    taetigkeitId: "fahrt",
    beginn: um(`${stunde}:00`),
    ende: um(`${stunde}:30`),
    notiz,
  });

const amAbend = async () => {
  const w = await werkstatt();
  w.server.stelleUhr(um("20:00"));
  return w;
};

describe("the notes of earlier bookings (#195)", () => {
  it("come newest first, each once per order, none empty", async () => {
    const { sandra, projekt } = await amAbend();
    await mitNotiz(sandra, "08", "Vorwand");
    await mitNotiz(sandra, "09", "Fliesen", projekt.projektId);
    await mitNotiz(sandra, "10", "");
    await mitNotiz(sandra, "11", "Vorwand");
    await mitNotiz(sandra, "12", "Vorwand", projekt.projektId);
    expect(await notizen(sandra)).toEqual({
      notizen: [
        { notiz: "Vorwand", projektId: projekt.projektId },
        { notiz: "Vorwand", projektId: null },
        { notiz: "Fliesen", projektId: projekt.projektId },
      ],
    });
  });

  it("are the caller's own only, for the owner and another business too", async () => {
    const { server, weber, sandra } = await amAbend();
    await mitNotiz(sandra, "08", "Vorwand");
    await mitNotiz(weber, "08", "Angebot");
    const nurAngebot = { notizen: [{ notiz: "Angebot", projektId: null }] };
    expect(await notizen(weber)).toEqual(nurAngebot);
    expect(await notizen(weber, `?nutzerId=${sandra.nutzerId}`)).toEqual(nurAngebot);
    const mia = await mitProjektzeit(server, "Café Elbblick", "elbblick");
    expect(await notizen(mia)).toEqual({ notizen: [] });
  });

  it("go with a deleted booking unless another one carries the same", async () => {
    const { sandra } = await amAbend();
    const erste = await mitNotiz(sandra, "08", "Vorwand");
    const zweite = await mitNotiz(sandra, "09", "Vorwand");
    const loeschen = async (buchung: Record<string, unknown>) => {
      const pfad = `${PZ}/buchungen/${buchung.buchungId}`;
      expect((await sandra.anfrage(pfad, { method: "DELETE" })).status).toBeLessThan(300);
    };
    await loeschen(zweite);
    expect((await notizen(sandra)).notizen).toHaveLength(1);
    await loeschen(erste);
    expect((await notizen(sandra)).notizen).toEqual([]);
  });
});
