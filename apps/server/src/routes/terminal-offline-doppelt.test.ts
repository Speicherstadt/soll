import { describe, expect, it } from "vitest";
import { offlineTablet } from "./terminal-offline-testhilfen.ts";
import { betriebMitTerminal, gekoppelt, JETZT, json, neuerServer } from "./terminal-testhilfen.ts";

const aufbau = async () => {
  const server = neuerServer();
  const { inhaber, mitarbeiterin: lea } = await betriebMitTerminal(server);
  const geraet = await gekoppelt(server, inhaber);
  const offline = await offlineTablet(geraet);
  await offline.anmelden();
  const live = () =>
    geraet.anfrage("/api/v1/kiosk/stempeln", {
      body: { ausweis: { pin: "471100" }, art: "kommen", geraetZeitpunkt: JETZT },
    });
  const eintrag = (gesendetAm: number) =>
    offline.stempeln({ nummer: 1, ausweis: { pin: "471100" }, geraetZeitpunkt: JETZT, gesendetAm });
  const stempel = async () =>
    (
      (await json(
        await inhaber.anfrage(`/api/v1/arbeitszeit/tag?nutzerId=${lea.nutzerId}&datum=2026-11-20`),
      )) as { stempelungen: { art: string; zeitpunkt: number }[] }
    ).stempelungen.map((s) => [s.art, s.zeitpunkt - JETZT]);
  return { server, live, eintrag, stempel };
};

describe("one tap at the terminal, live call given up after 15 s", { timeout: 60_000 }, () => {
  it("makes one stamp when the live call arrives after the entry of the queue", async () => {
    const e = await aufbau();
    e.server.stelleUhr(JETZT + 20_000);
    expect((await e.eintrag(JETZT + 20_000)).status).toBe(201);
    e.server.stelleUhr(JETZT + 40_000);
    await e.live();
    expect(await e.stempel()).toEqual([["kommen", 0]]);
  });

  it("makes one stamp when the live call arrives 90 s late, before the entry", async () => {
    const e = await aufbau();
    e.server.stelleUhr(JETZT + 90_000);
    expect((await e.live()).status).toBe(201);
    e.server.stelleUhr(JETZT + 100_000);
    await e.eintrag(JETZT + 100_000);
    expect(await e.stempel()).toHaveLength(1);
  });
});
