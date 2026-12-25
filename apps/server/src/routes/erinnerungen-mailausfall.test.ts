import { describe, expect, it } from "vitest";
import {
  erinnerungsLauf,
  erinnerungsSchleife,
  type LaufDeps,
} from "../modules/erinnerungen/index.ts";
import { cafe, TAG, um } from "./erinnerungen-testhilfen.ts";

const MAIL_AUS: LaufDeps["mail"] = async () => ({ ok: false });
const kanaele = (gesendet: Awaited<ReturnType<typeof erinnerungsLauf>>) =>
  gesendet.map((g) => g.kanal);

describe("a reminder nobody received", () => {
  it("goes out on a later run, and then once", async () => {
    const c = await cafe();
    await c.stempeln(c.mia, "kommen", um(TAG, "07:00"));
    const aus = await erinnerungsLauf({ ...c.deps, mail: MAIL_AUS }, um(TAG, "17:00"));
    expect(kanaele(aus)).toEqual(["keiner"]);
    expect(kanaele(await c.lauf(um(TAG, "17:05")))).toEqual(["mail"]);
    expect(await c.lauf(um(TAG, "17:06"))).toEqual([]);
    expect(c.smtp.empfangen).toHaveLength(1);
  });

  it("goes out later also when sending threw", async () => {
    const c = await cafe();
    await c.stempeln(c.mia, "kommen", um(TAG, "07:00"));
    const zeilen: string[] = [];
    const mail = async () => {
      throw new Error("socket");
    };
    const aus = await erinnerungsLauf({ ...c.deps, mail }, um(TAG, "17:00"), {
      log: (z) => zeilen.push(z),
    });
    expect(kanaele(aus)).toEqual(["keiner"]);
    expect(zeilen).toEqual(['{"msg":"erinnerungen fehlgeschlagen","fehler":"Error: socket"}']);
    expect(kanaele(await c.lauf(um(TAG, "17:01")))).toEqual(["mail"]);
  });

  it("is tried again after 10, then 20 minutes, not every minute, while the outage lasts", async () => {
    const c = await cafe();
    await c.stempeln(c.mia, "kommen", um(TAG, "07:00"));
    const wartend = new Map();
    const versuch = async (zeit: string) =>
      kanaele(await erinnerungsLauf({ ...c.deps, mail: MAIL_AUS }, um(TAG, zeit), { wartend }));
    expect(await versuch("17:00")).toEqual(["keiner"]);
    expect(await versuch("17:09")).toEqual([]);
    expect(await versuch("17:10")).toEqual(["keiner"]);
    expect(await versuch("17:29")).toEqual([]);
    expect(kanaele(await erinnerungsLauf(c.deps, um(TAG, "17:30"), { wartend }))).toEqual(["mail"]);
    expect(wartend.size).toBe(0);
  });

  it("is held back by the loop itself", async () => {
    const c = await cafe();
    await c.stempeln(c.mia, "kommen", um(TAG, "07:00"));
    const versuche: string[] = [];
    const laeufe: number[] = [];
    const mail: LaufDeps["mail"] = async ({ an }) => {
      versuche.push(an);
      return { ok: false };
    };
    const jetzt = () => {
      laeufe.push(1);
      return um(TAG, "17:00");
    };
    const stoppen = erinnerungsSchleife({ ...c.deps, mail }, jetzt, () => {}, 5);
    await expect.poll(() => laeufe.length).toBeGreaterThan(4);
    stoppen();
    expect(versuche).toHaveLength(1);
  });
});

it("a business whose run fails does not keep the others from their reminders", async () => {
  const c = await cafe();
  const bert = await c.server.inhaberMitBetrieb("Bäckerei Bert", "bert");
  for (const wer of [c.mia, bert]) await c.stempeln(wer, "kommen", um(TAG, "07:00"));
  // whichever business comes first in the run
  for (const [kaputt, heil] of [
    [c.mia, bert],
    [bert, c.mia],
  ] as const) {
    c.server.sqlite.run("DELETE FROM erinnerungen");
    c.server.sqlite.run(
      `CREATE TRIGGER kaputt BEFORE INSERT ON erinnerungen WHEN NEW.betrieb_id = '${kaputt.betriebId}'
       BEGIN SELECT RAISE(ABORT, 'disk'); END`,
    );
    const zeilen: string[] = [];
    const log = (zeile: string) => zeilen.push(zeile);
    const gesendet = await erinnerungsLauf(c.deps, um(TAG, "17:00"), { log });
    c.server.sqlite.run("DROP TRIGGER kaputt");
    expect(gesendet.map((g) => g.betriebId)).toEqual([heil.betriebId]);
    expect(zeilen).toHaveLength(1);
  }
});
