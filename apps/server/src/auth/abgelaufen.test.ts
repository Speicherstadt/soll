import { describe, expect, it, vi } from "vitest";
import { aussonderungsSchleife } from "../modules/arbeitszeit/index.ts";
import { kettePruefen } from "../modules/audit/index.ts";
import { offeneEinladungen } from "../modules/mitglieder/index.ts";
import { nutzungMerken, zugaengeVon, zugangFinden } from "../modules/zugaenge/index.ts";
import { testServer } from "../test-server.ts";
import { abgelaufenesLoeschen } from "./abgelaufen.ts";

/*
 * Invitations, API tokens, sessions and verification values go once they have expired (#217, class
 * K and Z of docs/loeschkonzept.md), and nothing that still holds or serves as a record goes along.
 */

const TAG_MS = 24 * 60 * 60 * 1000;
const NICHTS = { einladungen: 0, apiZugaenge: 0, sitzungen: 0, bestaetigungen: 0 };

const weber = async () => {
  const server = testServer();
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const sandra = await server.eingeladen(jonas, "mitarbeiter", "sandra");
  // the sessions made above run on the real clock of Better Auth, which the tests here do not move
  server.sqlite.run("DELETE FROM session");
  const zeilen: string[] = [];
  const loeschen = (jetzt = server.jetzt()) =>
    abgelaufenesLoeschen(server.db, server.schreibDb, jetzt, (zeile) => zeilen.push(zeile));
  const zahl = (tabelle: string, wo = "1") =>
    (server.sqlite.query(`SELECT count(*) AS n FROM ${tabelle} WHERE ${wo}`).get() as { n: number })
      .n;
  /** What the chain keeps of a row: who did what, and how many contents are still stored */
  const spur = (tabelle: string, id: string) => {
    const glieder = server.sqlite
      .query(
        `SELECT g.aktion, g.akteur, i.inhalt FROM audit_glieder g LEFT JOIN audit_inhalte i
         ON i.betrieb_id = g.betrieb_id AND i.seq = g.seq
         WHERE g.tabelle = ? AND g.zeile = ? ORDER BY g.seq`,
      )
      .all(tabelle, JSON.stringify([id])) as { aktion: string; akteur: string; inhalt: string }[];
    return {
      glieder: glieder.map(({ aktion, akteur }) => [aktion, akteur]),
      inhalte: glieder.map(({ inhalt }) => inhalt).filter((i) => i !== null && i !== "null"),
    };
  };
  return { server, jonas, sandra, zeilen, loeschen, zahl, spur };
};

type Weber = Awaited<ReturnType<typeof weber>>;

const einladen = async (wer: Weber["jonas"], name: string) => {
  const antwort = await wer.anfrage("/api/v1/einladungen", { body: { rolle: "extern", name } });
  return ((await antwort.json()) as { einladungId: string }).einladungId;
};

/** A session or verification value as Better Auth stores them, valid until an instant */
const sitzung = (w: Weber, id: string, bis: number) =>
  w.server.sqlite
    .query(
      `INSERT INTO session (id, expires_at, token, created_at, updated_at, ip_address, user_id)
       VALUES (?, ?, ?, 0, 0, '192.0.2.7', ?)`,
    )
    .run(id, bis, `token-${id}`, w.sandra.nutzerId);
const bestaetigung = (w: Weber, id: string, bis: number) =>
  w.server.sqlite
    .query(
      `INSERT INTO verification (id, identifier, value, expires_at, created_at, updated_at)
       VALUES (?, ?, 'x', ?, 0, 0)`,
    )
    .run(id, `challenge-${id}`, bis);

/** Signs in anew, as `weber` ended the sessions */
const anmelden = async (w: Weber) => {
  const { jonas } = w;
  await jonas.anfrage("/api/auth/sign-in/email", {
    body: { email: "weber@betrieb.test", password: "geheim-geheim-123" },
  });
  await jonas.anfrage("/api/auth/organization/set-active", {
    body: { organizationId: jonas.betriebId },
  });
  return jonas;
};

describe("expired invitations", () => {
  it("go at the instant they expire, with their contents, and leave who invited in the chain", async () => {
    const w = await weber();
    const id = await einladen(await anmelden(w), "Max Muster");
    const ablauf = w.server.jetzt() + 7 * TAG_MS;

    expect(w.loeschen(ablauf - 1)).toEqual(NICHTS);
    expect(offeneEinladungen(w.server.db, w.jonas.betriebId, ablauf - 1)).toHaveLength(1);

    expect(w.loeschen(ablauf)).toEqual({ ...NICHTS, einladungen: 1 });
    expect(w.zahl("einladungen", `einladung_id = '${id}'`)).toBe(0);
    expect(w.spur("einladungen", id)).toEqual({
      glieder: [
        ["einfuegen", w.jonas.nutzerId],
        ["loeschen", "system"],
      ],
      inhalte: [],
    });
    expect(w.zahl("audit_inhalte", "inhalt LIKE '%Max Muster%'")).toBe(0);
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it("stay once accepted: how a person came in is part of their Auskunft", async () => {
    const w = await weber();
    expect(w.loeschen(w.server.jetzt() + 400 * TAG_MS)).toEqual(NICHTS);
    expect(w.zahl("einladungen", `angenommen_von = '${w.sandra.nutzerId}'`)).toBe(1);
  });
});

describe("expired API tokens", () => {
  it("go at the instant they expire, those without an expiry or still valid stay", async () => {
    const w = await weber();
    const jonas = await anmelden(w);
    const anlegen = async (name: string, gueltigTage: number | null) =>
      (await (await jonas.anfrage("/api/v1/zugaenge", { body: { name, gueltigTage } })).json()) as {
        zugang: { zugangId: string };
        token: string;
      };
    const kurz = await anlegen("Kurz", 30);
    const lang = await anlegen("Lang", 90);
    const immer = await anlegen("Immer", null);
    // used on two days, so the row has several links with contents
    for (const tag of [1, 2]) {
      const jetzt = w.server.jetzt() + tag * TAG_MS;
      const gefunden = zugangFinden(w.server.db, kurz.token, jetzt);
      if (gefunden.ok) nutzungMerken(w.server.schreibDb, gefunden.zugang, jetzt);
    }
    const id = w.server.sqlite
      .query("SELECT zugang_id FROM api_zugaenge WHERE name = 'Kurz'")
      .values()[0]?.[0] as string;
    const ablauf = w.server.jetzt() + 30 * TAG_MS;

    expect(w.loeschen(ablauf - 1)).toEqual(NICHTS);
    expect(w.loeschen(ablauf)).toEqual({ ...NICHTS, apiZugaenge: 1 });
    const { db } = w.server;
    expect(
      zugaengeVon(db, jonas.betriebId, jonas.nutzerId)
        .map(({ name }) => name)
        .sort(),
    ).toEqual(["Immer", "Lang"]);
    expect(zugangFinden(db, kurz.token, ablauf)).toEqual({ ok: false, grund: "ungueltig" });
    for (const { token } of [lang, immer]) expect(zugangFinden(db, token, ablauf).ok).toBe(true);
    expect(w.spur("apiZugaenge", id)).toEqual({
      glieder: [
        ["einfuegen", jonas.nutzerId],
        ["aendern", jonas.nutzerId],
        ["aendern", jonas.nutzerId],
        ["loeschen", "system"],
      ],
      inhalte: [],
    });
    expect(kettePruefen(db, jonas.betriebId)).toEqual([]);
  });
});

describe("expired sessions and verification values", () => {
  it("go only after the instant until which Better Auth still takes them", async () => {
    const w = await weber();
    const jetzt = w.server.jetzt();
    for (const anlegen of [sitzung, bestaetigung]) {
      anlegen(w, "vorbei", jetzt - 1);
      anlegen(w, "genau", jetzt);
      anlegen(w, "gilt", jetzt + 1);
    }
    expect(w.loeschen()).toEqual({ ...NICHTS, sitzungen: 1, bestaetigungen: 1 });
    for (const tabelle of ["session", "verification"]) {
      expect(w.zahl(tabelle)).toBe(2);
      expect(w.zahl(tabelle, "id = 'vorbei'")).toBe(0);
    }
    expect(w.zahl("user")).toBe(2);
    expect(w.zahl("account")).toBe(2);
  });

  it("takes the hash of a reset link nobody used, never the record of who made it", async () => {
    const w = await weber();
    const jonas = await anmelden(w);
    const pfad = `/api/v1/mitglieder/${w.sandra.nutzerId}/passwortlink`;
    expect((await jonas.anfrage(pfad, { method: "POST" })).status).toBe(201);
    w.server.sqlite.run("DELETE FROM session");
    const passwort = "identifier LIKE 'passwort-%'";

    w.loeschen(w.server.jetzt() + TAG_MS - 1);
    expect(w.zahl("verification", passwort)).toBe(1);
    w.loeschen(w.server.jetzt() + TAG_MS + 1);
    expect(w.zahl("verification", passwort)).toBe(0);
    expect(w.zahl("passwort_vorgaenge", `erstellt_von = '${jonas.nutzerId}'`)).toBe(1);
    expect(kettePruefen(w.server.db, jonas.betriebId)).toEqual([]);
  });
});

describe("deleting what expired", () => {
  it("clears what has piled up in every business; a second run or a clock set back changes nothing", async () => {
    const w = await weber();
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const jonas = await anmelden(w);
    for (const wer of [jonas, jonas, mia]) await einladen(wer, "Alt");
    await jonas.anfrage("/api/v1/zugaenge", { body: { name: "Alt", gueltigTage: 30 } });
    w.server.sqlite.run("DELETE FROM session");
    const spaeter = w.server.jetzt() + 1000 * TAG_MS;
    expect(w.loeschen(spaeter)).toMatchObject({ einladungen: 3, apiZugaenge: 1 });

    const kopf = () => w.server.sqlite.query("SELECT * FROM audit_koepfe").all();
    const danach = kopf();
    expect(w.loeschen(spaeter)).toEqual(NICHTS);
    expect(w.loeschen(w.server.jetzt() - TAG_MS)).toEqual(NICHTS);
    expect(kopf()).toEqual(danach);
    for (const { betriebId } of [jonas, mia])
      expect(kettePruefen(w.server.db, betriebId)).toEqual([]);
  });

  it("goes on after a failure in one business, and logs neither person nor business", async () => {
    const w = await weber();
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    const jonas = await anmelden(w);
    await einladen(jonas, "Max Muster");
    await einladen(mia, "Lea Beispiel");
    w.server.sqlite.run("DELETE FROM session");
    sitzung(w, "vorbei", 1);
    w.server.sqlite.run(
      `CREATE TRIGGER stoerung BEFORE DELETE ON einladungen WHEN OLD.name = 'Max Muster'
       BEGIN SELECT RAISE(ABORT, 'Max Muster'); END`,
    );
    const ergebnis = w.loeschen(w.server.jetzt() + 8 * TAG_MS);
    expect(ergebnis).toMatchObject({ einladungen: 1, sitzungen: 1 });
    expect(w.zeilen.some((zeile) => zeile.includes("fehlgeschlagen"))).toBe(true);
    for (const wort of ["Max", "Lea", jonas.betriebId, mia.betriebId, jonas.nutzerId])
      expect(w.zeilen.join("\n")).not.toContain(wort);
    // rolled back as a whole: the row stays with its contents
    expect(w.zahl("einladungen", "name = 'Max Muster'")).toBe(1);
    expect(w.zahl("audit_inhalte", "inhalt LIKE '%Max Muster%'")).toBe(1);
    expect(kettePruefen(w.server.db, jonas.betriebId)).toEqual([]);
  });

  it("runs in the loop of the Aussonderung, also when that one fails", async () => {
    const w = await weber();
    vi.useFakeTimers();
    try {
      const danach = vi.fn();
      const log = vi.fn();
      const kaputt = {} as typeof w.server.db;
      const beenden = aussonderungsSchleife(kaputt, w.server.schreibDb, () => 1, log, 1000, {
        danach,
      });
      expect(danach).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(0);
      expect(log).toHaveBeenCalledTimes(1);
      expect(danach).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1000);
      expect(danach).toHaveBeenCalledTimes(2);
      beenden();
    } finally {
      vi.useRealTimers();
    }
  });
});
