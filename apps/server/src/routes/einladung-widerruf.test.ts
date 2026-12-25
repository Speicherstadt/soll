import { describe, expect, it } from "vitest";
import { kettePruefen } from "../modules/audit/index.ts";
import { testServer } from "../test-server.ts";
import { type Json, json } from "./monat-testhilfen.ts";

/* Seeing and revoking open invitations (#180) */

const EINLADUNGEN = "/api/v1/einladungen";
const KONTO = { benutzername: "max", passwort: "lange-genug-123" };
const WOCHE = 7 * 24 * 60 * 60 * 1000;

const weber = async () => {
  const server = testServer();
  const jonas = await server.inhaberMitBetrieb("Weber Haustechnik", "weber");
  const anna = await server.eingeladen(jonas, "planer", "anna");
  type Wer = Pick<typeof anna, "anfrage">;
  const einladen = async (wer: Wer, rolle = "mitarbeiter", name = "Max") => {
    const { einladungId, link } = await json(
      await wer.anfrage(EINLADUNGEN, { body: { rolle, name } }),
    );
    return { id: String(einladungId), token: String(link).split("/einladung/")[1] ?? "" };
  };
  const offene = async (wer: Wer) =>
    (await json(await wer.anfrage(EINLADUNGEN))).einladungen as Json[];
  const widerrufen = async (wer: Wer, id: string) =>
    (await wer.anfrage(`${EINLADUNGEN}/${id}`, { method: "DELETE" })).status;
  const annehmen = (token: string, konto = KONTO) =>
    server.browser().anfrage(`/api/v1/einladung/${token}/annehmen`, { body: konto });
  return { server, jonas, anna, einladen, offene, widerrufen, annehmen };
};

describe("open invitations", () => {
  it("show who, role, until when and by whom, never the link", async () => {
    const w = await weber();
    const { id, token } = await w.einladen(w.anna);
    expect(await w.offene(w.jonas)).toEqual([
      {
        einladungId: id,
        name: "Max",
        rolle: "mitarbeiter",
        gueltigBis: w.server.jetzt() + WOCHE,
        von: "anna",
        widerrufbar: true,
      },
    ]);
    expect(JSON.stringify(await w.offene(w.jonas))).not.toContain(token);
    await w.annehmen(token);
    expect(await w.offene(w.jonas)).toEqual([]);
  });

  it("leave the list when they run out or their maker left", async () => {
    const w = await weber();
    const { token } = await w.einladen(w.anna);
    await w.server.ausscheiden(w.jonas, w.anna.nutzerId);
    expect(await w.offene(w.jonas)).toEqual([]);
    expect((await w.annehmen(token)).status).toBe(404);
    await w.einladen(w.jonas);
    expect(await w.offene(w.jonas)).toHaveLength(1);
    w.server.stelleUhr(w.server.jetzt() + WOCHE);
    expect(await w.offene(w.jonas)).toEqual([]);
  });
});

describe("a revoked invitation", () => {
  it("opens nothing any more and stands in the chain", async () => {
    const w = await weber();
    const { id, token } = await w.einladen(w.jonas);
    expect(await w.widerrufen(w.jonas, id)).toBe(204);
    expect((await w.server.browser().anfrage(`/api/v1/einladung/${token}`)).status).toBe(404);
    expect((await w.annehmen(token)).status).toBe(404);
    expect(await w.offene(w.jonas)).toEqual([]);
    expect(await w.widerrufen(w.jonas, id)).toBe(404);
    const letzte = w.server.sqlite
      .query(
        "SELECT aktion, akteur FROM audit_glieder WHERE tabelle = 'einladungen' ORDER BY seq DESC",
      )
      .get();
    expect(letzte).toEqual({ aktion: "loeschen", akteur: w.jonas.nutzerId });
    expect(kettePruefen(w.server.db, w.jonas.betriebId)).toEqual([]);
  });

  it("is revoked within the roles one may invite, in one's own business", async () => {
    const w = await weber();
    const lohn = await w.einladen(w.jonas, "lohnbuero", "Lea");
    expect((await w.offene(w.anna))[0]).toMatchObject({ widerrufbar: false });
    expect(await w.widerrufen(w.anna, lohn.id)).toBe(403);
    const max = await w.einladen(w.jonas);
    const mia = await w.server.inhaberMitBetrieb("Café Elbblick", "elbblick");
    expect(await w.widerrufen(mia, max.id)).toBe(404);
    expect(await w.widerrufen(w.anna, max.id)).toBe(204);
  });

  it("and one accepted at the same time never both succeed", async () => {
    const w = await weber();
    for (const warten of [0, 1, 2, 3]) {
      const { id, token } = await w.einladen(w.jonas);
      const konto = { ...KONTO, benutzername: `max${warten}` };
      const annahme = w.annehmen(token, konto);
      for (let i = 0; i < warten; i++) await Promise.resolve();
      const [angenommen, widerrufen] = await Promise.all([annahme, w.widerrufen(w.jonas, id)]);
      expect([
        [201, 409],
        [404, 204],
      ]).toContainEqual([angenommen.status, widerrufen]);
      // whoever came too late keeps no account
      const konten = w.server.sqlite
        .query("SELECT id FROM user WHERE username = ?")
        .all(konto.benutzername);
      expect(konten).toHaveLength(angenommen.status === 201 ? 1 : 0);
    }
  });

  it("gives nothing to an acceptance already under way", async () => {
    const w = await weber();
    const { id, token } = await w.einladen(w.jonas);
    // the account is made before the invitation is used, as hashing its password takes a while
    const konto = await w.server.auth.kontoAnlegen({
      ...KONTO,
      name: "Max",
      einladungId: id,
    });
    if (!konto.ok) throw new Error(konto.grund);
    expect(await w.widerrufen(w.jonas, id)).toBe(204);
    expect(w.server.auth.mitglieder.einladungAnnehmen(token, konto.nutzerId)).toEqual({
      ok: false,
      grund: "unbekannt",
    });
    expect(w.server.sqlite.query("SELECT id FROM user WHERE username = 'max'").all()).toEqual([]);
  });
});
