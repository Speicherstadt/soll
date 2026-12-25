import { afterEach, expect, it, vi } from "vitest";
import { geraetVergessen, type Umgebung } from "../erinnerungen/push.ts";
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

afterEach(() => {
  vi.useRealTimers();
});

it.each(["server", "browser"])(
  "signs out although the %s never answers about the device",
  async (wer) => {
    vi.useFakeTimers();
    const nie = new Promise<never>(() => undefined);
    const abo = {
      endpoint: "https://push.test/a",
      toJSON: () => ({}),
      unsubscribe: () => (wer === "browser" ? nie : Promise.resolve(true)),
    };
    const umgebung: Umgebung = {
      registrierung: async () => ({
        pushManager: { getSubscription: async () => abo, subscribe: async () => abo },
      }),
      erlaubnis: async () => "granted",
      api: () => (wer === "server" ? nie : Promise.resolve({ ok: true, status: 204, daten: null })),
    };
    const senden = vi.fn(async () => ({ ok: true as const, status: 200, daten: {} }));
    const lauf = abmeldenAblauf({
      vergessen: () => geraetVergessen(umgebung),
      senden,
      loeschen: () => undefined,
      pruefen: async () => ({ art: "abgemeldet" }),
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(senden).toHaveBeenCalledTimes(1);
    expect(await lauf).toBe("");
  },
);

it.each(["registrierung", "getSubscription"])("signs out although %s never answers", async (wo) => {
  vi.useFakeTimers();
  const nie = new Promise<never>(() => undefined);
  const umgebung: Umgebung = {
    registrierung: () =>
      wo === "registrierung"
        ? nie
        : Promise.resolve({ pushManager: { getSubscription: () => nie, subscribe: () => nie } }),
    erlaubnis: async () => "granted",
    api: async () => ({ ok: true, status: 204, daten: null }),
  };
  const senden = vi.fn(async () => ({ ok: true as const, status: 200, daten: {} }));
  const lauf = abmeldenAblauf({
    vergessen: () => geraetVergessen(umgebung),
    senden,
    loeschen: () => undefined,
    pruefen: async () => ({ art: "abgemeldet" }),
  });
  await vi.advanceTimersByTimeAsync(5_000);
  expect(senden).toHaveBeenCalledTimes(1);
  expect(await lauf).toBe("");
});

it("ends the subscription a browser names only after the sign-out", async () => {
  vi.useFakeTimers();
  const unsubscribe = vi.fn(async () => true);
  const abo = { endpoint: "https://push.test/a", toJSON: () => ({}), unsubscribe };
  const spaet = new Promise<typeof abo>((fertig) => setTimeout(() => fertig(abo), 6_000));
  const vergessen = geraetVergessen({
    registrierung: async () => ({
      pushManager: { getSubscription: () => spaet, subscribe: async () => abo },
    }),
    erlaubnis: async () => "granted",
    api: async () => ({ ok: true, status: 204, daten: null }),
  });
  await vi.advanceTimersByTimeAsync(5_000);
  expect(await vergessen).toBe(true);
  expect(unsubscribe).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});
