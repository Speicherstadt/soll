import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { plusTage, type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { betriebRouten } from "../../../server/src/routes/betrieb.ts";
import type { dienstplanRouten } from "../../../server/src/routes/dienstplan.ts";
import type { personenRouten } from "../../../server/src/routes/personen.ts";
import { PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { anfrage, route } from "../api.ts";
import { demoAntwort } from "./demoApi.ts";

// the demo answers through `anfrage()` as in the app, with the type the server's route gives
beforeAll(() => {
  vi.stubEnv("VITE_DEMO", "1");
});
afterAll(() => {
  vi.unstubAllEnvs();
});

describe("demoApi", () => {
  test("returns demo business and records a clock-in", async () => {
    const betrieb = await anfrage(route<typeof betriebRouten, "/">("/api/v1/betrieb"));
    expect(betrieb.ok).toBe(true);
    if (betrieb.ok) expect(betrieb.daten.name).toBe("Weber Haustechnik");

    const stempel = await demoAntwort("/api/v1/arbeitszeit/stempel", {
      method: "POST",
      body: { art: "gehen" },
    });
    expect(stempel.ok).toBe(true);
  });

  // tdd-review finding: `bunx checks` (CI `check` job) fails with:
  // `apps/web/src/demo/demoDaten.ts:137  text in the code: Bäder Elbhof, 3. OG`
  test("demoDaten.ts contains no unlocalized German umlaut strings flagged by checks i18n", () => {
    const inhalt = readFileSync(resolve(import.meta.dirname, "demoDaten.ts"), "utf-8");
    const umlautZeilen = inhalt
      .split("\n")
      .map((zeile, index) => ({ zeile: index + 1, text: zeile }))
      .filter(({ text }) => /[äöüßÄÖÜ]/.test(text));
    expect(umlautZeilen).toEqual([]);
  });

  // tdd-review finding: `heuteStempeln` (apps/web/src/zeiten/heute.ts) posts to
  // `/api/v1/arbeitszeit/stempelungen`, whereas demoApi.ts only handles `/api/v1/arbeitszeit/stempel`.
  test("POST /api/v1/arbeitszeit/stempelungen appends a stamp to GET /api/v1/arbeitszeit/tag", async () => {
    const vorher = await anfrage(ressourcen.tag({}));
    expect(vorher.ok).toBe(true);
    const anzahlVorher = vorher.ok ? vorher.daten.stempelungen.length : 0;

    const stempel = await demoAntwort("/api/v1/arbeitszeit/stempelungen", {
      method: "POST",
      body: { art: "pause_anfang", geraetZeitpunkt: Date.now() },
    });
    expect(stempel.ok).toBe(true);

    const nachher = await anfrage(ressourcen.tag({}));
    expect(nachher.ok).toBe(true);
    if (nachher.ok) expect(nachher.daten.stempelungen.length).toBe(anzahlVorher + 1);
  });

  // tdd-review finding: `GET /api/v1/projektzeit/auslastung` returns flat fields instead of
  // `TeamAntwort` (`{ monat, jePersonSeit, team: { art: "team", ... } }`), causing `teamZustand`
  // in apps/web/src/auslastung/zustand.ts to return `{ art: "fehler" }`.
  test("GET /api/v1/projektzeit/auslastung matches TeamAntwort shape", async () => {
    const antwort = await anfrage(ressourcen.auslastung("2026-10"));
    expect(antwort.ok).toBe(true);
    if (antwort.ok) {
      expect(antwort.daten.team).toBeDefined();
      expect(antwort.daten.team?.art).toBe("team");
      const team = antwort.daten.team;
      expect(typeof ("anwesendMinuten" in team ? team.anwesendMinuten : undefined)).toBe("number");
    }
  });

  // tdd-review finding: `GET /api/v1/arbeitszeit/erinnerungen` returns `geraetAktiv`, `inhaber`
  // and `regeln: { ausstempeln, monat }` instead of `ErinnerungAnsicht`
  // (`vapidSchluessel`, `mail`, `geraete`, `regeln: { gehenMinuten, pauseVorlauf, monatTag }`).
  test("GET /api/v1/arbeitszeit/erinnerungen matches ErinnerungAnsicht shape", async () => {
    const antwort = await anfrage(ressourcen.erinnerungen());
    expect(antwort.ok).toBe(true);
    if (antwort.ok) {
      expect(typeof antwort.daten.vapidSchluessel).toBe("string");
      expect(typeof antwort.daten.mail).toBe("boolean");
      expect(typeof antwort.daten.geraete).toBe("number");
      expect(typeof antwort.daten.regeln.gehenMinuten).toBe("number");
      expect(typeof antwort.daten.regeln.pauseVorlauf).toBe("number");
      expect(typeof antwort.daten.regeln.monatTag).toBe("number");
    }
  });

  // tdd-review finding: `GET /api/v1/arbeitszeit/datev` returns `beraternummer`/`mandantennummer`
  // and omits `postenarten` instead of `DatevAnsicht` (`beraterNr`, `mandantenNr`, `postenarten`).
  test("GET /api/v1/arbeitszeit/datev matches DatevAnsicht shape", async () => {
    const antwort = await anfrage(ressourcen.datev());
    expect(antwort.ok).toBe(true);
    if (antwort.ok) {
      expect(antwort.daten).toHaveProperty("beraterNr");
      expect(antwort.daten).toHaveProperty("mandantenNr");
      expect(Array.isArray(antwort.daten.postenarten)).toBe(true);
    }
  });

  test("GET /api/v1/projektzeit/auswertung answers the filtered bookings with money (#140)", async () => {
    // the demo books the last three days before today
    const heute = tagInBerlin(Date.now()) as Tag;
    const woche = { von: plusTage(heute, -7), bis: heute };
    const alle = await anfrage(ressourcen.auswertung(woche));
    expect(alle.ok).toBe(true);
    if (!alle.ok) return;
    expect(alle.daten.buchungen.length).toBeGreaterThan(1);
    expect(alle.daten.summe.minuten).toBe(
      alle.daten.buchungen.reduce((summe, b) => summe + b.minuten, 0),
    );
    expect(typeof alle.daten.summe.cent).toBe("number");
    const petersen = await anfrage(ressourcen.auswertung({ ...woche, kundeId: "k2" }));
    if (!petersen.ok) throw new Error("demo");
    expect(petersen.daten.buchungen.every((b) => b.kunde?.kundeId === "k2")).toBe(true);
    const leer = await anfrage(ressourcen.auswertung({ von: "2026-01-01", bis: "2026-01-31" }));
    if (!leer.ok) throw new Error("demo");
    expect(leer.daten.buchungen).toEqual([]);
  });

  test("GET /api/v1/projektzeit/auslastung/gebucht sums Jonas's own bookings of the month (#146)", async () => {
    // yesterday 7:00 to 11:30 and today 7:15 to 9:45, both on an order with a billable activity
    const heute = tagInBerlin(Date.now()) as Tag;
    const monat = plusTage(heute, -1).slice(0, 7);
    const minuten = 270 + (heute.startsWith(monat) ? 150 : 0);
    const antwort = await anfrage(ressourcen.auslastungGebucht(monat));
    if (!antwort.ok) throw new Error("demo");
    expect(antwort.daten.eigene).toEqual({
      gebuchtMinuten: minuten,
      abrechenbarMinuten: minuten,
      internMinuten: 0,
      abrechenbarProzent: 100,
    });
  });

  test("GET /api/v1/projektzeit/auswertung prices like Weber in docs/demo.md: 60 €, Wartung 65 €", async () => {
    const heute = tagInBerlin(Date.now()) as Tag;
    const antwort = await anfrage(ressourcen.auswertung({ von: plusTage(heute, -7), bis: heute }));
    if (!antwort.ok) throw new Error("demo");
    const abrechenbar = antwort.daten.buchungen.filter((b) => b.taetigkeit.abrechenbar);
    expect(abrechenbar.length).toBeGreaterThan(0);
    for (const b of abrechenbar)
      expect(b.centProStunde, b.taetigkeit.name).toBe(
        b.taetigkeit.name === "Wartung" ? 6_500 : 6_000,
      );
  });

  test("the stopwatch's day and the evaluation agree on Jonas's bookings, for the week of Heute (#143)", async () => {
    const gestern = plusTage(tagInBerlin(Date.now()) as Tag, -1);
    const tag = await anfrage(ressourcen.stoppuhr({ tag: gestern }));
    const auswertung = await anfrage(ressourcen.auswertung({ von: gestern, bis: gestern }));
    if (!tag.ok || !auswertung.ok) throw new Error("demo");
    expect(tag.daten.tag).toBe(gestern);
    expect(tag.daten.gebuchtMinuten).toBe(270);
    // stamped that long, so the booking lies in a shift
    expect(tag.daten.gestempeltMinuten).toBe(270);
    expect(tag.daten.buchungen.every((b) => b.kommen !== null)).toBe(true);
    expect(tag.daten.buchungen.map((b) => b.buchungId)).toEqual(
      auswertung.daten.buchungen
        .filter((b) => b.person.nutzerId === tag.daten.nutzerId)
        .map((b) => b.buchungId),
    );
  });

  test("GET /api/v1/projektzeit/stundennachweise/vorschau matches Vorschau shape", async () => {
    const antwort = await anfrage(
      ressourcen.nachweisVorschau({ projektId: "p1", von: "2026-11-26", bis: "2026-11-26" }),
    );
    expect(antwort.ok).toBe(true);
    if (antwort.ok) {
      expect(Array.isArray(antwort.daten.zeilen)).toBe(true);
      expect(typeof antwort.daten.summeMinuten).toBe("number");
      expect(typeof antwort.daten.kunde.name).toBe("string");
      expect(typeof antwort.daten.auftrag.name).toBe("string");
    }
  });

  // tdd-review finding: `ressourcen.woche` (apps/web/src/abfragen/schluessel.ts:98) queries
  // `/api/v1/dienstplan/woche?standortId=...&tag=YYYY-MM-DD`, but `wocheDaten` in demoApi.ts:148-149
  // reads `query.get("jahr")` and `query.get("woche")` instead of `tag`, always returning KW 48.
  test("GET /api/v1/dienstplan/woche honors the tag query parameter", async () => {
    const antwort = await anfrage(ressourcen.woche({ standortId: "st1", tag: "2026-12-07" }));
    expect(antwort.ok).toBe(true);
    if (antwort.ok) {
      expect(antwort.daten.tage).toContain("2026-12-07");
      expect(antwort.daten.kw).toEqual({ jahr: 2026, nummer: 50 });
    }
  });

  test("GET /api/v1/dienstplan/woche names the holidays of the week", async () => {
    const antwort = await anfrage(ressourcen.woche({ standortId: "st1", tag: "2026-12-25" }));
    expect(antwort.ok && antwort.daten.feiertage).toEqual([
      { tag: "2026-12-25", name: "1. Weihnachtstag" },
      { tag: "2026-12-26", name: "2. Weihnachtstag" },
    ]);
  });

  // tdd-review finding: `demoApi.ts:107,125` introduces unlocalized German umlaut strings
  // ("Frühschicht", "Spätschicht") which fail CI `bunx checks` i18n check.
  test("demoApi.ts contains no unlocalized German umlaut strings flagged by checks i18n", () => {
    const inhalt = readFileSync(resolve(import.meta.dirname, "demoApi.ts"), "utf-8");
    const umlautZeilen = inhalt
      .split("\n")
      .map((zeile, index) => ({ zeile: index + 1, text: zeile }))
      .filter(({ text }) => /[äöüßÄÖÜ]/.test(text));
    expect(umlautZeilen).toEqual([]);
  });

  test("GET /api/v1/personen/:id/angaben returns valid Angaben shape without crashing AngabenDialog", async () => {
    const antwort = await anfrage(ressourcen.angaben("jonas"));
    expect(antwort.ok).toBe(true);
    if (antwort.ok) {
      expect(Array.isArray(antwort.daten.mutterschutz)).toBe(true);
      expect(typeof antwort.daten.wechselschicht).toBe("boolean");
      expect(typeof antwort.daten.abruf).toBe("boolean");
    }
  });

  // tdd-review finding: `demoApi.ts` does not handle `PUT /api/v1/personen/:id/angaben` in
  // `schreiben()`, so saving in `AngabenDialog` returns `{ ok: true }` and the invalidated
  // `GET /api/v1/personen/:id/angaben` immediately resets the form to empty defaults.
  test("PUT /api/v1/personen/:id/angaben persists and returns the saved Angaben", async () => {
    const gespeichert = {
      geburtsdatum: "2009-06-01",
      wechselschicht: true,
      abruf: false,
      mutterschutz: [{ von: "2026-11-01", bis: null }],
    };
    const put = await anfrage(
      route<typeof personenRouten, "/:nutzerId/angaben", "$put">("/api/v1/personen/jonas/angaben"),
      { method: "PUT", body: gespeichert },
    );
    expect(put.ok).toBe(true);
    if (put.ok) expect(put.daten).toEqual(gespeichert);

    const get = await anfrage(ressourcen.angaben("jonas"));
    expect(get.ok).toBe(true);
    if (get.ok) expect(get.daten).toEqual(gespeichert);
  });

  // tdd-review finding: `demoApi.ts` does not handle `POST` / `DELETE /api/v1/dienstplan/kalender`
  // in `schreiben()`. `KalenderDialog` expects `{ abo: { angelegtAm, sprache }, url: string }` on
  // POST and passes `url` to `webcalVon(url)` (`url.replace(...)`), crashing with TypeError when
  // `{ ok: true }` is returned.
  test("POST and DELETE /api/v1/dienstplan/kalender issue and revoke a calendar feed link", async () => {
    const post = await anfrage(
      route<typeof dienstplanRouten, "/kalender", "$post">(PFAD.kalender),
      { body: { sprache: "de" } },
    );
    expect(post.ok).toBe(true);
    if (post.ok) {
      expect(typeof post.daten.url).toBe("string");
      expect(post.daten.url).toMatch(/^https?:\/\/.+\.ics$/);
      expect(typeof post.daten.abo?.angelegtAm).toBe("number");
    }

    const aktiv = await anfrage(ressourcen.kalender());
    expect(aktiv.ok).toBe(true);
    if (aktiv.ok) expect(aktiv.daten.abo).not.toBeNull();

    const del = await demoAntwort("/api/v1/dienstplan/kalender", { method: "DELETE" });
    expect(del.ok).toBe(true);

    const nachher = await anfrage(ressourcen.kalender());
    expect(nachher.ok).toBe(true);
    if (nachher.ok) expect(nachher.daten.abo).toBeNull();
  });
  // tdd-review finding: the demo week answered `summen: null` with no day in `nichtHinterlegt`, so
  // the week read „Soll nicht hinterlegt:“ naming no day while each weekday showed its 7:48
  test("the demo week counts Soll, Ist and balance of its days", async () => {
    const woche = await anfrage(ressourcen.arbeitswoche({ tag: "2026-11-12" }));
    expect(woche.ok).toBe(true);
    if (!woche.ok) return;
    expect(woche.daten.nichtHinterlegt).toEqual([]);
    // Soll Mo–Fr 7:48; worked 9th 7:50, 12th 8:27, 13th 7:46, 14th 7:06, 15th 8:02
    expect(woche.daten.summen).toEqual({ sollMinuten: 2340, istMinuten: 2351, saldoMinuten: 11 });
  });

  // tdd-review finding: the demo answered a stop with `{ ok: true }`, without the ended booking, so
  // `gestopptText` (stoppuhr/text.ts) read `ende` of undefined and the bar said nothing
  test("a stop answers with the booking it ended, on whole minutes as the server does", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 0, 5, 8, 0, 40) });
    try {
      const start = { projektId: "p1", taetigkeitId: "t2" };
      await demoAntwort("/api/v1/projektzeit/stoppuhr/start", { body: start });
      vi.setSystemTime(Date.UTC(2026, 0, 5, 9, 25, 10));
      const stopp = await demoAntwort("/api/v1/projektzeit/stoppuhr/stopp", { body: {} });
      const beginn = Date.UTC(2026, 0, 5, 8);
      const beendet = { ...start, beginn, ende: beginn + 85 * 60_000, minuten: 85 };
      expect(stopp).toMatchObject({ ok: true, daten: { beendet } });

      await demoAntwort("/api/v1/projektzeit/stoppuhr/start", { body: start });
      vi.setSystemTime(Date.UTC(2026, 0, 5, 9, 25, 30));
      const kurz = await demoAntwort("/api/v1/projektzeit/stoppuhr/stopp", { body: {} });
      expect(kurz).toMatchObject({ ok: true, daten: { beendet: null } });
    } finally {
      vi.useRealTimers();
    }
  });

  test("the list of everyone's month closes what may be closed together (#213)", async () => {
    const lesen = async () => {
      const antwort = await anfrage(ressourcen.monatsuebersicht("2026-10"));
      return antwort.ok ? antwort.daten.personen : [];
    };
    const bereit = (await lesen()).filter((person) => person.gesammelt);
    expect(bereit.map((person) => person.nutzerId)).toEqual(["anna", "jonas"]);
    await demoAntwort("/api/v1/arbeitszeit/monat/abschliessen", {
      body: { monat: "2026-10", nutzerId: "anna", gesammelt: true },
    });
    const anna = (await lesen()).find((person) => person.nutzerId === "anna");
    expect(anna).toMatchObject({ abgeschlossenAm: expect.any(Number), gesammelt: false });
  });

  test("passkeys can be added, renamed and removed without asking the device (#211)", async () => {
    const namen = async () => {
      const antwort = await anfrage(ressourcen.passkeys());
      return antwort.ok ? antwort.daten.passkeys.map((p) => p.name) : [];
    };
    expect(await namen()).toEqual(["iPhone"]);
    await demoAntwort("/api/auth/passkey/verify-registration", { body: { name: "Laptop" } });
    expect(await namen()).toEqual(["iPhone", "Laptop"]);
    const body = { name: "Tablet" };
    await demoAntwort(`${PFAD.passkeys}/pk1`, { method: "PATCH", body });
    expect(await namen()).toEqual(["Tablet", "Laptop"]);
    await demoAntwort(`${PFAD.passkeys}/pk1`, { method: "DELETE" });
    expect(await namen()).toEqual(["Laptop"]);
  });
});
