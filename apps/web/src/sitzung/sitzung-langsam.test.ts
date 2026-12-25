import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("solid-js", () => ({
  createSignal: (anfang: unknown) => {
    const stand = { wert: anfang };
    return [
      () => stand.wert,
      (neu: unknown) => {
        stand.wert = neu;
      },
    ];
  },
}));
vi.mock("../abfragen/client.ts", () => ({ abfrageCache: { clear: () => undefined } }));

const betrieb = (nutzerId: string) => ({ betriebId: "b", nutzerId, module: {} });

/** The app on a device that keeps Anna's business, with a server that takes 6 s to answer */
const geladen = async (antwort: unknown, status = 200) => {
  vi.stubGlobal(
    "fetch",
    () => new Promise((f) => setTimeout(() => f(Response.json(antwort, { status })), 6_000)),
  );
  return import("./sitzung.ts");
};

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  const fach = new Map([["soll.betrieb", JSON.stringify(betrieb("anna"))]]);
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => fach.get(name) ?? null,
    setItem: (name: string, wert: string) => fach.set(name, wert),
    removeItem: (name: string) => fach.delete(name),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("opens with the business kept after 5 s and takes the answer that comes later", async () => {
  const { sitzungLaden, sitzung } = await geladen(betrieb("anna"));
  const erste = sitzungLaden();
  await vi.advanceTimersByTimeAsync(5_000);
  expect((await erste).art).toBe("offline");
  await vi.advanceTimersByTimeAsync(1_000);
  expect(sitzung().art).toBe("bereit");
  expect((await sitzungLaden()).art).toBe("bereit");
});

it("takes a late answer that the session has ended", async () => {
  const { sitzungLaden, sitzung } = await geladen({ fehler: "nicht_angemeldet" }, 401);
  void sitzungLaden();
  await vi.advanceTimersByTimeAsync(6_000);
  expect(sitzung().art).toBe("abgemeldet");
  expect(localStorage.getItem("soll.betrieb")).toBeNull();
});

it("names who signed in, never the person kept on the device", async () => {
  const { sitzungNeu } = await geladen(betrieb("ben"));
  const neu = sitzungNeu();
  await vi.advanceTimersByTimeAsync(6_000);
  expect(await neu).toMatchObject({ art: "bereit", betrieb: { nutzerId: "ben" } });
});
