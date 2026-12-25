import { expect, it, vi } from "vitest";
import { abmeldenAblauf } from "./abmelden.ts";

const ablauf = async (verbunden: boolean) => {
  const reihenfolge: string[] = [];
  const loeschen = vi.fn();
  const ergebnis = await abmeldenAblauf({
    vergessen: async () => {
      reihenfolge.push("vergessen");
      return verbunden;
    },
    senden: async () => {
      reihenfolge.push("senden");
      return { ok: true, status: 200, daten: {} };
    },
    loeschen,
    pruefen: async () => ({ art: "abgemeldet" }),
  });
  return { ergebnis, reihenfolge, geloescht: loeschen.mock.calls.length };
};

it("ends the device's reminders while the session still lives, then signs out", async () => {
  expect(await ablauf(true)).toEqual({
    ergebnis: "",
    reihenfolge: ["vergessen", "senden"],
    geloescht: 1,
  });
});

it("stays signed in without a connection, so the reminders do not outlive the session", async () => {
  expect(await ablauf(false)).toEqual({
    ergebnis: "netz",
    reihenfolge: ["vergessen"],
    geloescht: 0,
  });
});
