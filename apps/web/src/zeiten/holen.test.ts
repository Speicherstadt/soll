import { afterEach, describe, expect, it, vi } from "vitest";
import { ressourcen } from "../abfragen/schluessel.ts";
import type { GemerkterTag } from "../offline/ablage.ts";
import { type Geladen, tagHolen } from "./holen.ts";
import type { TagAnsicht } from "./typen.ts";

const tag = (jetzt: number, name = "Tom"): TagAnsicht =>
  ({ nutzerId: "tom", name, tag: "2026-11-20", jetzt }) as TagAnsicht;

const antwortet = (status: number, body: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
const ohneNetz = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );

const offline = (gemerkt?: GemerkterTag) => ({
  wartende: () => [],
  merken: vi.fn(async () => {}),
  gemerkt: async () => gemerkt,
});

/** A server that answers after `ms` */
const langsam = (ms: number, body: unknown) =>
  vi.stubGlobal(
    "fetch",
    () => new Promise((fertig) => setTimeout(() => fertig(Response.json(body)), ms)),
  );

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("tagHolen", () => {
  it("keeps the day and its distance to the server's clock, and stores it on the device", async () => {
    const jetzt = Date.now() + 60_000;
    antwortet(200, tag(jetzt));
    const geraet = offline();
    const neu = await tagHolen(ressourcen.tag({}), geraet, undefined);
    expect(neu.ansicht?.jetzt).toBe(jetzt);
    expect(neu.abstand).toBeGreaterThan(50_000);
    expect(neu).toMatchObject({ fehler: "", ohneNetz: false });
    expect(geraet.merken).toHaveBeenCalledWith({ ansicht: tag(jetzt), abstand: neu.abstand });
  });

  it("keeps the day shown when the network is gone, without an error", async () => {
    ohneNetz();
    const vorher: Geladen = { ansicht: tag(1), abstand: 5, fehler: "", ohneNetz: false };
    expect(await tagHolen(ressourcen.tag({}), offline(), vorher)).toEqual({
      ...vorher,
      ohneNetz: true,
    });
  });

  it("brings back the day kept on the device when nothing is shown yet and there is no network", async () => {
    ohneNetz();
    const gemerkt = { ansicht: tag(2, "gemerkt"), abstand: 7 };
    expect(await tagHolen(ressourcen.tag({}), offline(gemerkt), undefined)).toEqual({
      ansicht: gemerkt.ansicht,
      abstand: 7,
      fehler: "",
      ohneNetz: true,
    });
  });

  it("brings back the day kept on the device when a proxy answers while the server starts", async () => {
    const gemerkt = { ansicht: tag(2, "gemerkt"), abstand: 7 };
    for (const [text, status] of [
      ["404 page not found", 404],
      ["Bad Gateway", 502],
      ["", 200],
    ] as const) {
      vi.stubGlobal("fetch", async () => new Response(text, { status }));
      expect(await tagHolen(ressourcen.tag({}), offline(gemerkt), undefined)).toMatchObject({
        ansicht: gemerkt.ansicht,
        fehler: "",
        ohneNetz: true,
      });
    }
  });

  it("names a refusal and keeps what was shown", async () => {
    antwortet(403, { fehler: "keine_berechtigung" });
    const vorher: Geladen = { ansicht: tag(1), abstand: 5, fehler: "", ohneNetz: false };
    expect(await tagHolen(ressourcen.tag({}), undefined, vorher)).toEqual({
      ...vorher,
      fehler: "keine_berechtigung",
    });
    expect(await tagHolen(ressourcen.tag({}), undefined, undefined)).toEqual({
      ansicht: null,
      abstand: 0,
      fehler: "keine_berechtigung",
      ohneNetz: false,
    });
  });

  it("shows an answer that is here without waiting for the device's storage", async () => {
    antwortet(200, tag(3, "neu"));
    const geraet = { ...offline(), gemerkt: () => new Promise<never>(() => undefined) };
    expect(await tagHolen(ressourcen.tag({}), geraet, undefined)).toMatchObject({
      ansicht: { name: "neu" },
    });
  });

  it("waits for a slow server when a day shows already or none is kept", async () => {
    vi.useFakeTimers();
    const vorher: Geladen = { ansicht: tag(1, "alt"), abstand: 0, fehler: "", ohneNetz: false };
    const gemerkt = { ansicht: tag(2, "gemerkt"), abstand: 7 };
    for (const [geraet, da] of [
      [offline(gemerkt), vorher],
      [offline(), undefined],
    ] as const) {
      langsam(6_000, tag(3, "neu"));
      const geladen = tagHolen(ressourcen.tag({}), geraet, da);
      await vi.advanceTimersByTimeAsync(6_000);
      expect(await geladen).toMatchObject({ ansicht: { name: "neu" }, ohneNetz: false });
    }
  });

  it("opens with the day kept after 5 s and hands on the answer that comes later", async () => {
    vi.useFakeTimers();
    langsam(6_000, tag(3, "neu"));
    const nachtragen = vi.fn(() => true);
    const geraet = offline({ ansicht: tag(2, "gemerkt"), abstand: 7 });
    const merken = vi.spyOn(geraet, "merken");
    const geladen = tagHolen(ressourcen.tag({}), geraet, undefined, nachtragen);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await geladen).toMatchObject({ ansicht: { name: "gemerkt" }, ohneNetz: true });
    expect(nachtragen).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(nachtragen).toHaveBeenCalledWith(
      expect.objectContaining({ ansicht: tag(3, "neu"), ohneNetz: false }),
    );
    expect(merken).toHaveBeenCalledWith(expect.objectContaining({ ansicht: tag(3, "neu") }));
  });

  it("does not keep a late answer on the device when the day was loaded again since", async () => {
    vi.useFakeTimers();
    langsam(6_000, tag(3, "vor dem Tipp"));
    const geraet = offline({ ansicht: tag(2, "gemerkt"), abstand: 7 });
    const merken = vi.spyOn(geraet, "merken");
    void tagHolen(ressourcen.tag({}), geraet, undefined, () => false);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(merken).not.toHaveBeenCalled();
  });
});
