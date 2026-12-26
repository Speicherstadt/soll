import { describe, expect, it } from "vitest";
import {
  kinderkrankentage,
  mindestlohnAm,
  minijobGrenzeAm,
} from "../../packages/arbeitszeit/src/jahreswerte/index.ts";
import { ARBZG_3, latin1 } from "./fixtures.ts";
import { bericht, pruefeAlles } from "./gesetze.ts";
import type { Norm } from "./liste.ts";
import { antwort, nachgestellt } from "./nachgestellt.ts";

const ROH = latin1(ARBZG_3);
const GII = "https://www.gesetze-im-internet.de";
const norm = (id: string, paragraf: string, sha256 = ""): Norm => ({
  id,
  norm: `§ ${paragraf} ArbZG`,
  url: `${GII}/arbzg/__${paragraf}.html`,
  zweck: "Arbeitszeit",
  sha256,
});
const WERTE = { mindestlohnAm, minijobGrenzeAm, kinderkrankentage };
const REGELN = "### R-02 Tag\n\n§ 3 ArbZG\n";
const seite = { status: 200, bytes: ROH, headers: { "content-type": "text/html" } };

const lauf = (heute: string, normen: Norm[], antworten = {}) =>
  pruefeAlles(
    { heute, normen, regeln: REGELN, werte: WERTE, bekannteMiLoV: 5 },
    nachgestellt(antworten),
  );

describe("a run of the Gesetzeswächter", () => {
  it("reports a norm without a hash as a finding, as no change of it would be seen, and its hash", async () => {
    const { ergebnis, stand } = await lauf("2026-11-21", [norm("arbzg-3", "3")], {
      [`${GII}/arbzg/__3.html`]: seite,
    });
    expect(ergebnis.warnungen).toEqual([]);
    expect(ergebnis.befunde.map((b) => b.titel)).toEqual(["Normen ohne Stand"]);
    expect(ergebnis.befunde[0]?.text).toContain("§ 3 ArbZG");
    const text = bericht("2026-11-21", ergebnis, stand);
    expect(text).toContain("## Noch kein Stand");
    expect(text).toContain(`§ 3 ArbZG: \`${stand[0]?.sha256}\``);
  });

  it("brings changed norms and missing yearly values together", async () => {
    const { ergebnis, stand } = await lauf("2027-10-04", [norm("arbzg-3", "3", "0".repeat(64))], {
      [`${GII}/arbzg/__3.html`]: seite,
      [`${GII}/milov6/`]: antwort(503),
    });
    expect(ergebnis.befunde.map((b) => b.titel)).toEqual([
      "§ 3 ArbZG geändert",
      "Mindestlohn 2028 nicht hinterlegt",
      "Minijob-Grenze 2028 nicht hinterlegt",
      "Kinderkrankentage 2028 nicht hinterlegt",
    ]);
    expect(ergebnis.befunde[0]?.text).toContain("R-02");
    const text = bericht("2027-10-04", ergebnis, stand);
    expect(text).toContain("1 Norm(en) beobachtet, 0 noch ohne Stand: 0 gleich, 1 geändert");
    expect(text).toContain("### Mindestlohn 2028 nicht hinterlegt");
    expect(text).toContain("## Warnungen");
    expect(text).toContain("milov6");
  });

  it("reports that it is blind when most norms do not answer, the same way every week", async () => {
    const HASH = "0".repeat(64);
    const vier = ["3", "4", "5", "6"].map((p) => norm(`arbzg-${p}`, p, HASH));
    const ohne = (...stumm: string[]) =>
      Object.fromEntries(
        ["3", "4", "5", "6"].map((p) => [
          `${GII}/arbzg/__${p}.html`,
          stumm.includes(p) ? antwort(503) : seite,
        ]),
      );
    const befund = async (...stumm: string[]) =>
      (await lauf("2026-11-21", vier, ohne(...stumm))).ergebnis.befunde.find(
        (b) => b.schluessel === "normen-nicht-erreicht",
      );
    expect(await befund("3", "4")).toBeUndefined();
    expect(await befund("3", "4", "5")).toBeDefined();
    expect(await befund("3", "4", "5", "6")).toEqual(await befund("3", "4", "5"));
  });

  it("names in the report a norm that could not be fetched yet and has no state", async () => {
    const { ergebnis, stand } = await lauf("2026-11-21", [norm("arbzg-4", "4")], {
      [`${GII}/arbzg/__4.html`]: antwort(503),
    });
    expect(ergebnis.befunde.map((b) => b.titel)).toEqual([
      "Die meisten Normen sind nicht erreichbar",
      "Normen ohne Stand",
    ]);
    const text = bericht("2026-11-21", ergebnis, stand);
    expect(text).toContain("§ 4 ArbZG: noch nicht erreicht");
    expect(text).toContain(
      "1 Norm(en) beobachtet, 1 noch ohne Stand: 0 gleich, 0 geändert, 0 erstmals erreicht, 0 nicht mehr abrufbar, 1 nicht erreicht.",
    );
  });
});
