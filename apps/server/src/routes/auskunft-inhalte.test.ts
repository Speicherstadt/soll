import { describe, expect, it } from "vitest";
import { schreiben } from "../modules/audit/index.ts";
import { JETZT, type Json, json, type Person, weber } from "./monat-testhilfen.ts";

type Weber = Awaited<ReturnType<typeof weber>>;
type Fassung = {
  tabelle: string;
  gueltigVon: string;
  gueltigBis: string;
  geloescht: boolean;
  inhalt: Json;
};

const eigene = async (wer: Person) => json(await wer.anfrage("/api/v1/auskunft"));
const fassungen = (daten: Json, tabelle: string) =>
  (daten.fruehereFassungen as Fassung[]).filter((f) => f.tabelle === tabelle);

/** Writes as Jonas through the chain, for rows the routes would take long to reach */
const alsJonas = (w: Weber, jetzt: number, arbeit: Parameters<typeof schreiben>[2]) =>
  schreiben(
    w.server.schreibDb,
    { betriebId: w.jonas.betriebId, akteur: w.jonas.nutzerId, jetzt },
    arbeit,
  );

const schicht = (w: Weber, nutzerId: string, rolle: string) => ({
  betriebId: w.jonas.betriebId,
  schichtId: "schicht-1",
  standortId: "ort-1",
  tag: "2026-11-23",
  beginn: JETZT,
  ende: JETZT + 3_600_000,
  pauseMinuten: 0,
  rolle,
  nutzerId,
  angelegtVon: w.jonas.nutzerId,
  angelegtAm: JETZT,
});

describe("what the chain still holds of replaced and deleted rows, in the Auskunft", () => {
  it("shows a replaced version with its span, and no version for the row as it is", async () => {
    const w = await weber();
    const pfad = `/api/v1/personen/${w.sandra.nutzerId}/angaben`;
    const angaben = { geburtsdatum: null, wechselschicht: false, abruf: false };
    const mutterschutz = [{ von: "2026-03-17", bis: "2026-06-23" }];
    await w.jonas.anfrage(pfad, { method: "PUT", body: { ...angaben, mutterschutz } });
    expect((await eigene(w.sandra)).fruehereFassungen).toEqual([]);
    w.server.stelleUhr(JETZT + 60_000);
    await w.jonas.anfrage(pfad, { method: "PUT", body: { ...angaben, mutterschutz: [] } });
    expect(fassungen(await eigene(w.sandra), "personenangaben")).toEqual([
      {
        nr: expect.any(Number),
        tabelle: "personenangaben",
        gueltigVon: new Date(JETZT).toISOString(),
        gueltigBis: new Date(JETZT + 60_000).toISOString(),
        geloescht: false,
        inhalt: { ...angaben, mutterschutz, geaendertAm: new Date(JETZT).toISOString() },
      },
    ]);
    // the owner's copy is an allowlist and leaves them out
    const inhaber = await json(
      await w.jonas.anfrage(`/api/v1/auskunft?nutzerId=${w.sandra.nutzerId}`),
    );
    expect(inhaber).not.toHaveProperty("fruehereFassungen");
  });

  it("holds deleted rows without their secrets, once where only a secret changed", async () => {
    const w = await weber();
    const zeile = { betriebId: w.jonas.betriebId, nutzerId: w.sandra.nutzerId };
    alsJonas(w, JETZT, (s) => {
      s.einfuegen("pushAbos", {
        ...zeile,
        aboId: "abo-1",
        endpunktHash: "GEHEIM-endpunkt",
        abo: "GEHEIM-abo",
        sprache: "pl",
        angelegtAm: JETZT,
      });
      s.einfuegen("kalenderAbos", {
        ...zeile,
        tokenHash: "GEHEIM-kalender-1",
        sprache: "tr",
        angelegtAm: JETZT,
      });
      s.aendern("kalenderAbos", zeile, { tokenHash: "GEHEIM-kalender-2" });
      s.einfuegen("pins", { ...zeile, pinHash: "GEHEIM-pin-1", pinKennung: "GEHEIM-kennung" });
      s.aendern("pins", zeile, { pinHash: "GEHEIM-pin-2", fehlversuche: 2 });
      s.loeschen("pushAbos", { aboId: "abo-1" });
      s.loeschen("kalenderAbos", zeile);
    });
    const daten = await eigene(w.sandra);
    expect(JSON.stringify(daten)).not.toContain("GEHEIM");
    expect(fassungen(daten, "pushAbos")).toMatchObject([
      { geloescht: true, inhalt: { aboId: "abo-1", sprache: "pl" } },
    ]);
    expect(fassungen(daten, "kalenderAbos")).toMatchObject([
      { geloescht: true, inhalt: { sprache: "tr" } },
    ]);
    expect(fassungen(daten, "pins")).toMatchObject([
      { geloescht: false, inhalt: { fehlversuche: 0 } },
    ]);
  });

  it("gives of a shift that went to someone else only what was the person's, and no one's name", async () => {
    const w = await weber();
    alsJonas(w, JETZT, (s) => {
      s.einfuegen("schichten", schicht(w, w.sandra.nutzerId, "Bad"));
      s.einfuegen("schichttausche", {
        betriebId: w.jonas.betriebId,
        tauschId: "tausch-1",
        schichtId: "schicht-1",
        anbieterId: w.sandra.nutzerId,
        status: "offen",
        angebotenAm: JETZT,
      });
      s.aendern(
        "schichttausche",
        { tauschId: "tausch-1" },
        { status: "uebernommen", uebernehmerId: w.anna.nutzerId, grund: "Arzttermin" },
      );
      s.aendern("schichten", { schichtId: "schicht-1" }, { nutzerId: w.anna.nutzerId });
      s.aendern("schichten", { schichtId: "schicht-1" }, { rolle: "Küche" });
    });
    const sandra = await eigene(w.sandra);
    expect(fassungen(sandra, "schichten")).toMatchObject([
      { geloescht: false, inhalt: { schichtId: "schicht-1", rolle: "Bad" } },
    ]);
    expect(fassungen(sandra, "schichttausche")).toMatchObject([{ inhalt: { status: "offen" } }]);
    const text = JSON.stringify(sandra.fruehereFassungen);
    for (const fremd of [w.anna.nutzerId, w.jonas.nutzerId, "Küche", "Arzttermin"])
      expect(text).not.toContain(fremd);
    expect(fassungen(await eigene(w.anna), "schichten")).toMatchObject([
      { inhalt: { rolle: "Bad" } },
    ]);
  });
});

describe("the parts of the Auskunft about work and account", () => {
  it("names the model's break deduction, the tablet of a stamp and the site of a shift", async () => {
    const w = await weber();
    const { betriebId } = w.jonas;
    const [ort] = w.server.sqlite.query("SELECT standort_id AS id FROM standorte").all() as {
      id: string;
    }[];
    alsJonas(w, JETZT, (s) => {
      s.einfuegen("terminals", {
        betriebId,
        terminalId: "tablet-1",
        name: "Eingang Nord",
        tokenHash: "GEHEIM-tablet",
        angelegtVon: w.jonas.nutzerId,
        angelegtAm: JETZT,
      });
      s.einfuegen("stempelungen", {
        betriebId,
        stempelId: "stempel-1",
        nutzerId: w.sandra.nutzerId,
        art: "kommen",
        zeitpunkt: JETZT,
        quelle: "terminal",
        terminalId: "tablet-1",
        erstelltVon: w.sandra.nutzerId,
        erstelltAm: JETZT,
      });
      s.einfuegen("schichten", {
        ...schicht(w, w.sandra.nutzerId, "Bad"),
        standortId: ort?.id ?? "",
      });
    });
    const daten = await eigene(w.sandra);
    expect(daten.arbeitszeitmodelle).toMatchObject([{ modell: { pausenabzug: false } }]);
    const stempel = daten.stempelungen as Json[];
    expect(stempel.find((s) => s.stempelId === "stempel-1")?.terminal).toEqual({
      terminalId: "tablet-1",
      name: "Eingang Nord",
    });
    expect(stempel.find((s) => s.stempelId !== "stempel-1")?.terminal).toBeNull();
    expect(daten.schichten).toMatchObject([
      { standort: { standortId: ort?.id, name: "Werkstatt" } },
    ]);
    expect(JSON.stringify(daten)).not.toContain("GEHEIM");
  });

  it("lists the person's sessions here and without a business, never one elsewhere or a token", async () => {
    const w = await weber();
    const vorher = (await eigene(w.sandra)).sitzungen as Json[];
    const sitzung = w.server.sqlite.query(
      `INSERT INTO session (id, expires_at, token, created_at, updated_at, user_agent, user_id, active_organization_id)
       VALUES (?1, ?2, 'GEHEIM-' || ?1, ?2, ?2, ?3, ?4, ?5)`,
    );
    sitzung.run("s1", JETZT, "ohne Betrieb", w.sandra.nutzerId, null);
    sitzung.run("s2", JETZT, "anderer Betrieb", w.sandra.nutzerId, "betrieb-2");
    sitzung.run("s3", JETZT, "Annas Browser", w.anna.nutzerId, null);
    const daten = await eigene(w.sandra);
    expect(daten.sitzungen).toHaveLength(vorher.length + 1);
    expect(daten.sitzungen).toContainEqual({
      angelegtAm: new Date(JETZT).toISOString(),
      zuletztErneuertAm: new Date(JETZT).toISOString(),
      gueltigBis: new Date(JETZT).toISOString(),
      ipAdresse: null,
      browser: "ohne Betrieb",
    });
    const text = JSON.stringify(daten);
    for (const fremd of ["GEHEIM", "anderer Betrieb", "Annas Browser"])
      expect(text).not.toContain(fremd);
  });
});
