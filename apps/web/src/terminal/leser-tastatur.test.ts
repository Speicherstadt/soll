import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Taste } from "./eingabe.ts";
import { kioskTastatur, RUHE_MS } from "./leser.ts";

const NUMMER = "0040856714";

type Extra = { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean; repeat?: boolean };

/** The kiosk's keyboard on a page of its own; `fokus` is the kind of element that has the focus */
const aufbau = (fokus: "input" | "button" | null = null) => {
  const element = { closest: (wahl: string) => (wahl === fokus ? element : null), blur: vi.fn() };
  const fenster = new EventTarget();
  vi.stubGlobal("window", fenster);
  vi.stubGlobal("document", { activeElement: fokus && element });
  const ereignisse: string[] = [];
  const tastatur = kioskTastatur((nummer) => ereignisse.push(`karte ${nummer}`));
  const aufhoeren = tastatur.starten();
  const weghoeren = tastatur.hoeren((t: Taste) =>
    ereignisse.push(t.art === "ziffer" ? t.ziffer : t.art),
  );
  /** Presses a key `nach` ms after the one before; true if the browser may still act on it */
  const taste = (key: string, nach: number, extra: Extra = {}): boolean => {
    vi.advanceTimersByTime(nach);
    const event = new Event("keydown", { cancelable: true });
    const werte = { key, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...extra };
    for (const [name, value] of Object.entries({ ...werte, timeStamp: Date.now() }))
      Object.defineProperty(event, name, { value });
    return fenster.dispatchEvent(event);
  };
  const tippen = (zeichen: string, nach: number) => [...zeichen].map((z) => taste(z, nach));
  return { ereignisse, taste, tippen, aufhoeren, weghoeren };
};

describe("the kiosk's keyboard (#171)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // docs/terminal.md, "USB-Leser": 50 ms between two characters at most, and spaces do not count
  it("takes a number a reader types with spaces between its bytes as a tag", () => {
    const { ereignisse, taste, tippen } = aufbau();
    tippen("01 02 6f 6c 8a", 30);
    taste("Enter", 30);
    expect(ereignisse.map((e) => e.replaceAll(" ", ""))).toEqual(["karte01026f6c8a"]);
  });

  it("does not let a space within a reader's number press the button in focus", () => {
    const { tippen } = aufbau("button");
    expect(tippen("01 02 6f 6c 8a", 10)).not.toContain(true);
  });

  it("does not let a second Enter of the reader press the button in focus, a person's does", () => {
    const { ereignisse, taste, tippen } = aufbau("button");
    tippen(NUMMER, 10);
    expect(taste("Enter", 10)).toBe(false);
    expect(taste("Enter", 10)).toBe(false);
    expect(taste("Enter", 60)).toBe(true);
    expect(ereignisse).toEqual([`karte ${NUMMER}`]);
  });

  // docs/terminal.md, "USB-Leser": 10 to 30 ms between two keys
  it("counts a second Enter from the first one, at the slowest interval the docs recommend", () => {
    const { ereignisse, taste, tippen } = aufbau("button");
    tippen(NUMMER, 30);
    expect(taste("Enter", 30)).toBe(false);
    expect(taste("Enter", 30)).toBe(false);
    expect(ereignisse).toEqual([`karte ${NUMMER}`]);
  });

  it("deletes the digit typed just before, although it is still held back", () => {
    const { ereignisse, taste } = aufbau();
    taste("4", 200);
    taste("9", 60);
    taste("Backspace", 60);
    taste("7", 60);
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual(["4", "9", "loeschen", "7"]);
  });

  it("does not confirm a PIN with the reader's Enter", () => {
    const { ereignisse, taste, tippen } = aufbau();
    tippen("471100", 60);
    taste(NUMMER.charAt(0), 60);
    tippen(NUMMER.slice(1), 10);
    taste("Enter", 10);
    expect(ereignisse).toEqual(["4", "7", "1", "1", "0", "0", `karte ${NUMMER}`]);
  });

  it("leaves the keys to a text field, so the pairing code can be typed", () => {
    const { ereignisse, taste, tippen } = aufbau("input");
    expect(tippen("ABCD2345", 10)).not.toContain(false);
    expect(taste("Backspace", 10)).toBe(true);
    expect(taste("Enter", 10)).toBe(true);
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual([]);
  });

  it("leaves shortcuts to the browser: no digit and no part of a number", () => {
    const { ereignisse, taste } = aufbau();
    for (const extra of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }])
      expect(taste("1", 200, extra)).toBe(true);
    expect(taste("Enter", 200, { ctrlKey: true })).toBe(true);
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual([]);
  });

  it("takes a digit key held down for a person, although it repeats as fast as a reader", () => {
    const { ereignisse, taste } = aufbau();
    taste("4", 0);
    for (const nach of [500, 30, 30, 30, 30, 30, 30]) taste("4", nach, { repeat: true });
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual(["4", "4", "4", "4", "4", "4", "4", "4"]);
  });

  it("leaves the space bar and a person's Enter to the button in focus", () => {
    const { ereignisse, taste } = aufbau("button");
    expect(taste(" ", 200)).toBe(true);
    expect(taste("Enter", 200)).toBe(true);
    expect(ereignisse).toEqual([]);
  });

  it("gives digits to nobody once the number pad is gone, a tag still counts", () => {
    const { ereignisse, tippen, taste, weghoeren } = aufbau();
    weghoeren();
    tippen("471100", 60);
    taste("Enter", 60);
    expect(ereignisse).toEqual([]);
    tippen(NUMMER, 10);
    taste("Enter", 10);
    expect(ereignisse).toEqual([`karte ${NUMMER}`]);
  });

  it("is silent after the kiosk is closed, also in the middle of a number", () => {
    const { ereignisse, tippen, aufhoeren } = aufbau();
    tippen(NUMMER, 10);
    aufhoeren();
    vi.advanceTimersByTime(RUHE_MS);
    tippen(NUMMER, 10);
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual([]);
  });
});
