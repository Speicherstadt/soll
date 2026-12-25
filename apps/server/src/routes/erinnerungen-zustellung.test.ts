import { expect, it } from "vitest";
import { erinnerungsLauf, type LaufDeps } from "../modules/erinnerungen/index.ts";
import { cafe, PFAD, TAG, um } from "./erinnerungen-testhilfen.ts";

it("waits at most six hours between two tries", async () => {
  const c = await cafe();
  await c.stempeln(c.mia, "kommen", um(TAG, "07:00"));
  const jetzt = um(TAG, "17:00");
  const schluessel = [
    c.mia.betriebId,
    JSON.stringify([c.mia.nutzerId, "ausstempeln", String(um(TAG, "07:00"))]),
  ].join(" ");
  const wartend = new Map([[schluessel, { ab: jetzt, danach: 6 * 3600_000 }]]);
  await erinnerungsLauf({ ...c.deps, mail: async () => ({ ok: false }) }, jetzt, { wartend });
  expect(wartend.get(schluessel)).toEqual({ ab: jetzt + 6 * 3600_000, danach: 6 * 3600_000 });
});

it("a reminder one device took does not come again when another device is taken back meanwhile", async () => {
  const c = await cafe();
  await c.stempeln(c.mia, "kommen", um(TAG, "07:00"));
  const handy = (await c.abonnieren(c.mia, "handy")).geraet.json.endpoint;
  const pc = (await c.abonnieren(c.mia, "pc")).geraet.json.endpoint;
  // Mia signs out on the PC while the push is on its way: the push service then answers 410
  const push: LaufDeps["push"] = async (anfrage) => {
    if (anfrage.url !== pc) return c.dienst.senden(anfrage);
    const weg = await c.mia.anfrage(`${PFAD}/abos`, { method: "DELETE", body: { endpoint: pc } });
    expect(weg.status).toBe(204);
    return { status: 410 };
  };
  const zeilen: string[] = [];
  const erster = await erinnerungsLauf({ ...c.deps, push }, um(TAG, "17:00"), {
    log: (z) => zeilen.push(z),
  });
  await c.lauf(um(TAG, "17:10"));
  const anHandy = c.dienst.zugestellt.filter((z) => z.endpoint === handy).length;
  expect({ kanaele: erster.map((g) => g.kanal), anHandy, zeilen }).toEqual({
    kanaele: ["push"],
    anHandy: 1,
    zeilen: [],
  });
});
