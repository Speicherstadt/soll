import { describe, expect, it } from "vitest";
import { kartenKennung, terminalSchluesselAus, uidNormalisieren } from "./geheimnis.ts";

describe("the keys and the UID of a card (S-802)", () => {
  it("reads a UID as Web NFC gives it and as typed", () => {
    expect(uidNormalisieren("04:de:5f:1e:ac:c0:40")).toBe("04DE5F1EACC040");
    expect(uidNormalisieren(" 04 DE 5F 1E AC C0 40 ")).toBe("04DE5F1EACC040");
    expect(uidNormalisieren("a1-b2-c3-d4")).toBe("A1B2C3D4");
  });

  // the tag 01 026F6C8A in the four formats of a usual EM4100 reader (yarongtech.com, "125khz usb rfid
  // reader": 10D, 10H, 8D, 8H): all five bytes or the lower four in hex, the lower four or three in
  // decimal; numbers worked out by hand, 0x026F6C8A = 40856714 and 0x6F6C8A = 7302282
  it.each([
    ["0040856714", "0040856714"],
    ["01026f6c8a", "01026F6C8A"],
    ["07302282", "07302282"],
    ["026f6c8a", "026F6C8A"],
    ["01-02-6F-6C-8A", "01026F6C8A"],
  ])("takes an EM4100 tag as the reader types it: %s", (getippt, uid) => {
    expect(uidNormalisieren(getippt)).toBe(uid);
  });

  // 40 data bits (priority1design.com.au/em4100_protocol.html): at most 2^40 − 1, 13 digits
  it("takes a decimal number without leading zeros as it is, up to the largest an EM4100 holds", () => {
    expect(uidNormalisieren("40856714")).toBe("40856714");
    expect(uidNormalisieren("856714")).toBe("856714");
    expect(uidNormalisieren("1099511627775")).toBe("1099511627775");
    expect(uidNormalisieren("0040856714")).not.toBe(uidNormalisieren("40856714"));
  });

  it("refuses numbers no EM4100 reader gives: too short, too long, odd hex, other letters", () => {
    for (const falsch of ["85663", "010995116277751", "1026f6c8a", "01026f6c8", "01026f6c8g"])
      expect(uidNormalisieren(falsch)).toBeNull();
  });

  it("refuses a UID that is not 4, 7 or 10 bytes of hex", () => {
    expect(uidNormalisieren("04de5f1eacc0")).toBeNull();
    expect(uidNormalisieren("04de5f1eacc0zz")).toBeNull();
    expect(uidNormalisieren("")).toBeNull();
  });

  it("derives a key of its own for each purpose", () => {
    const schluessel = terminalSchluesselAus(new Uint8Array(32).fill(7));
    const werte = [schluessel.pin, schluessel.karte, schluessel.beleg, schluessel.spalten].map(
      (wert) => Buffer.from(wert).toString("hex"),
    );
    expect(new Set(werte).size).toBe(4);
  });

  it("gives a UID another lookup value in each business", () => {
    const { karte } = terminalSchluesselAus(new Uint8Array(32).fill(7));
    expect(kartenKennung(karte, "a", "04DE5F1EACC040")).not.toBe(
      kartenKennung(karte, "b", "04DE5F1EACC040"),
    );
    expect(kartenKennung(karte, "a", "04DE5F1EACC040")).toMatch(/^[0-9a-f]{64}$/);
  });
});
