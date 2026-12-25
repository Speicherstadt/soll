import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RUHE_MS } from "../terminal/leser.ts";
import { kartenleser } from "./karteLeser.ts";

const NUMMER = "0040856714";

/** What the dialog has of the browser's fields: a name, a value and its change event */
class Feld extends EventTarget {
  constructor(
    readonly name: string,
    public value = "",
  ) {
    super();
  }
}
class Eingabe extends Feld {}
class Liste extends Feld {}

/** The open dialog; keys go to the field in focus as the browser would report them */
const aufbau = () => {
  const fenster = new EventTarget();
  vi.stubGlobal("window", fenster);
  vi.stubGlobal("HTMLInputElement", Eingabe);
  vi.stubGlobal("HTMLSelectElement", Liste);
  const nummern: string[] = [];
  const schliessen = kartenleser("uid", (nummer) => nummern.push(nummer));
  /** Presses a key `nach` ms after the one before; true if the browser may still act on it */
  const taste = (ziel: Feld, key: string, nach: number): boolean => {
    vi.advanceTimersByTime(nach);
    const event = new Event("keydown", { cancelable: true });
    const werte = { key, ctrlKey: false, altKey: false, metaKey: false, repeat: false };
    for (const [name, value] of Object.entries({ ...werte, target: ziel, timeStamp: Date.now() }))
      Object.defineProperty(event, name, { value });
    return fenster.dispatchEvent(event);
  };
  const tippen = (ziel: Feld, zeichen: string, nach: number) =>
    [...zeichen].map((z) => taste(ziel, z, nach));
  return { nummern, taste, tippen, schliessen };
};

describe("a USB reader in the dialog that enters a card (#171)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // docs/terminal.md, "USB-Leser": spaces do not count, and the reader's Enter does not save
  it("takes a number with spaces, and its Enter does not save", () => {
    const { nummern, taste, tippen } = aufbau();
    const feld = new Eingabe("uid");
    tippen(feld, "01 02 6f 6c 8a", 30);
    expect(taste(feld, "Enter", 30)).toBe(false);
    expect(nummern.map((n) => n.replaceAll(" ", ""))).toEqual(["01026f6c8a"]);
  });

  it("does not save with a second Enter of the reader, but with a person's", () => {
    const { nummern, taste, tippen } = aufbau();
    const feld = new Eingabe("uid");
    tippen(feld, NUMMER, 10);
    expect(taste(feld, "Enter", 10)).toBe(false);
    expect(taste(feld, "Enter", 10)).toBe(false);
    expect(taste(feld, "Enter", 60)).toBe(true);
    expect(nummern).toEqual([NUMMER]);
  });

  it("does not let a space within the number open the list in focus", () => {
    const { tippen } = aufbau();
    // the first character is the browser's: only the next one tells a reader from a person
    expect(tippen(new Liste("nutzerId"), "01 02 6f 6c 8a", 10).slice(1)).not.toContain(true);
  });

  it("leaves a key of an NTAG 424 DNA alone, however fast it comes in", () => {
    const { nummern, taste, tippen } = aufbau();
    const schluessel = new Eingabe("datei");
    expect(tippen(schluessel, "B62A9BAF092439BD43C62AEE96B970C5", 10)).not.toContain(false);
    expect(taste(schluessel, "Enter", 10)).toBe(true);
    vi.advanceTimersByTime(RUHE_MS);
    expect(nummern).toEqual([]);
  });

  it("puts a list back as if the person had chosen the entry, so the dialog follows", () => {
    const { nummern, tippen } = aufbau();
    const art = new Liste("art", "ntag424");
    const gemeldet: string[] = [];
    art.addEventListener("change", () => gemeldet.push(art.value));
    tippen(art, "e", 10);
    // the browser jumps to "Einfache Karte"
    art.value = "uid";
    tippen(art, "1026f6c8a", 10);
    vi.advanceTimersByTime(RUHE_MS);
    expect(nummern).toEqual(["e1026f6c8a"]);
    expect(gemeldet).toEqual(["ntag424"]);
  });

  it("hears nothing once the dialog is closed, also in the middle of a number", () => {
    const { nummern, taste, tippen, schliessen } = aufbau();
    const feld = new Eingabe("uid");
    tippen(feld, NUMMER, 10);
    schliessen();
    vi.advanceTimersByTime(RUHE_MS);
    tippen(feld, NUMMER, 10);
    expect(taste(feld, "Enter", 10)).toBe(true);
    expect(nummern).toEqual([]);
  });
});
