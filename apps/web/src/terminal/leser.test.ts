import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leserFolge, RUHE_MS } from "./leser.ts";

/** EM4100 tags as USB readers type them (docs/terminal.md, "USB-Leser") */
const DEZIMAL = "0040856714";
const HEX = "01026f6c8a";

/** What came out of the run: tags and characters typed by hand, in order */
const aufbau = () => {
  const ereignisse: string[] = [];
  const folge = leserFolge({
    onNummer: (nummer) => ereignisse.push(`karte ${nummer}`),
    onHand: (zeichen) => ereignisse.push(`hand ${zeichen}`),
  });
  /** Types characters `abstand` ms apart, the clock running along */
  const tippen = (zeichen: string, abstand: number) => {
    for (const eines of zeichen) {
      vi.advanceTimersByTime(abstand);
      folge.zeichen(eines, Date.now());
    }
  };
  return { ereignisse, folge, tippen };
};

describe("telling a keyboard reader from a person (#171)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("takes a fast run with Enter as a tag, whatever the reader's format", () => {
    for (const nummer of [DEZIMAL, HEX, "02:6f:6c:8a", "40856714"]) {
      const { ereignisse, folge, tippen } = aufbau();
      tippen(nummer, 10);
      expect(ereignisse).toEqual([]);
      expect(folge.abschliessen()).toBe(true);
      expect(ereignisse).toEqual([`karte ${nummer}`]);
    }
  });

  it("draws the line at 50 ms between two characters", () => {
    const leser = aufbau();
    leser.tippen("471100", 50);
    expect(leser.folge.abschliessen()).toBe(true);
    expect(leser.ereignisse).toEqual(["karte 471100"]);

    const mensch = aufbau();
    mensch.tippen("471100", 51);
    expect(mensch.folge.abschliessen()).toBe(false);
    expect(mensch.ereignisse.join("")).toBe("hand 4hand 7hand 1hand 1hand 0hand 0");
  });

  it("leaves a PIN to the person when a single interval is slow", () => {
    const { ereignisse, folge, tippen } = aufbau();
    tippen("471", 30);
    tippen("1", 51);
    tippen("00", 30);
    expect(folge.abschliessen()).toBe(false);
    expect(ereignisse).toEqual(["hand 471", "hand 100"]);
  });

  it("needs six characters: fewer in a row can be fingers rolling over the keys", () => {
    const { ereignisse, folge, tippen } = aufbau();
    tippen("47110", 20);
    expect(folge.abschliessen()).toBe(false);
    expect(ereignisse).toEqual(["hand 47110"]);
  });

  it("gives a digit typed by hand on after a tenth of a second, not before", () => {
    const { ereignisse, tippen } = aufbau();
    tippen("4", 0);
    vi.advanceTimersByTime(RUHE_MS - 1);
    expect(ereignisse).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(ereignisse).toEqual(["hand 4"]);
    expect(RUHE_MS).toBe(100);
  });

  it("takes a tag without Enter once the reader is silent", () => {
    const { ereignisse, folge, tippen } = aufbau();
    tippen(DEZIMAL, 10);
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual([`karte ${DEZIMAL}`]);
    // an Enter after that belongs to nobody's run
    expect(folge.abschliessen()).toBe(false);
    expect(ereignisse).toHaveLength(1);
  });

  it("keeps two tags apart, and digits typed before a tag", () => {
    const { ereignisse, folge, tippen } = aufbau();
    tippen("99", 60);
    tippen(DEZIMAL[0] ?? "", 60);
    tippen(DEZIMAL.slice(1), 10);
    folge.abschliessen();
    tippen(HEX, 10);
    folge.abschliessen();
    expect(ereignisse).toEqual(["hand 9", "hand 9", `karte ${DEZIMAL}`, `karte ${HEX}`]);
  });

  it("drops what is too long for a card's number, such as a QR code from a hand scanner", () => {
    const { ereignisse, folge, tippen } = aufbau();
    tippen("7".repeat(43), 10);
    expect(folge.abschliessen()).toBe(true);
    expect(ereignisse).toEqual([]);
    tippen("7".repeat(40), 10);
    folge.abschliessen();
    expect(ereignisse).toEqual([`karte ${"7".repeat(40)}`]);
  });

  it("forgets a run that has not ended", () => {
    const { ereignisse, folge, tippen } = aufbau();
    tippen(DEZIMAL, 10);
    folge.vergessen();
    vi.advanceTimersByTime(RUHE_MS);
    expect(ereignisse).toEqual([]);
  });
});
