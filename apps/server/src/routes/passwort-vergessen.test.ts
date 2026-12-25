import { describe, expect, it } from "vitest";
import { CLIENT_IP_HEADER } from "../auth/client-ip.ts";
import type { Mailer, Nachricht } from "../modules/mail/index.ts";
import { TEST_URL } from "../test-server.ts";
import { json, NEU, weber } from "./passwort-testhilfen.ts";

/** An instance that sends mail into a list; `fertig` waits until everything after the answer ran */
const mitMail = async (mail?: Mailer) => {
  const post: Nachricht[] = [];
  const w = await weber({
    mail:
      mail ??
      (async (nachricht) => {
        post.push(nachricht);
        return { ok: true };
      }),
  });
  const vergessen = (email: string) =>
    w.server.browser().anfrage("/api/v1/passwort-vergessen", { body: { email } });
  const fertig = () => new Promise((weiter) => setTimeout(weiter, 20));
  const token = () => /\/passwort\/([\w-]+)/.exec(post.at(-1)?.text ?? "")?.[1] ?? "";
  return { ...w, post, vergessen, fertig, token };
};

const mailAnmelden = async (w: Awaited<ReturnType<typeof mitMail>>, password: string) =>
  (
    await w.server
      .browser()
      .anfrage("/api/auth/sign-in/email", { body: { email: "weber@betrieb.test", password } })
  ).status;

describe("POST /api/v1/passwort-vergessen (#208)", () => {
  it("sends the owner a link that sets a new password once, for an hour", async () => {
    const w = await mitMail();
    expect(await json(await w.vergessen("Weber@Betrieb.test"))).toEqual({ ok: true });
    await w.fertig();
    expect(w.post).toHaveLength(1);
    expect(w.post[0]?.an).toBe("weber@betrieb.test");
    const token = w.token();
    expect(await w.setzen(token)).toBe(200);
    expect(await mailAnmelden(w, NEU)).toBe(200);
    expect(await w.setzen(token)).toBe(404);
    const vorgaenge = w.server.sqlite
      .query("SELECT art, erstellt_von FROM passwort_vorgaenge")
      .all();
    expect(vorgaenge).toEqual([{ art: "mail", erstellt_von: w.jonas.nutzerId }]);

    await w.vergessen("weber@betrieb.test");
    await w.fertig();
    w.server.stelleUhr(w.server.jetzt() + 60 * 60 * 1000);
    expect(await w.setzen(w.token())).toBe(404);
  });

  it("answers the same for no account, and before it looks anything up", async () => {
    const w = await mitMail(() => new Promise(() => undefined));
    const bekannt = await w.vergessen("weber@betrieb.test");
    // the answer is there while neither the lookup nor the mail has begun
    expect(w.server.sqlite.query("SELECT id FROM verification").all()).toEqual([]);
    const unbekannt = await w.vergessen("niemand@betrieb.test");
    expect(unbekannt.status).toBe(bekannt.status);
    expect(await unbekannt.text()).toBe(await bekannt.text());
    expect([...unbekannt.headers]).toEqual([...bekannt.headers]);
    await w.fertig();
    expect(w.server.sqlite.query("SELECT id FROM verification").all()).toHaveLength(1);
  });

  it("never mails to the placeholder address of a person without e-mail", async () => {
    const w = await mitMail();
    const { email } = w.server.sqlite
      .query("SELECT email FROM user WHERE username = 'sandra'")
      .get() as { email: string };
    expect(email).toMatch(/\.invalid$/);
    expect((await w.vergessen(email)).status).toBe(202);
    await w.fertig();
    expect(w.post).toEqual([]);
    expect(w.server.sqlite.query("SELECT id FROM verification").all()).toEqual([]);
  });

  it("limits mails per mailbox without saying so, and calls per client address", async () => {
    const w = await mitMail();
    for (let i = 0; i < 5; i++) expect((await w.vergessen("weber@betrieb.test")).status).toBe(202);
    await w.fertig();
    expect(w.post).toHaveLength(3);

    const von = async (ip: string) =>
      (
        await w.server.app.request(`${TEST_URL}/api/v1/passwort-vergessen`, {
          method: "POST",
          headers: { [CLIENT_IP_HEADER]: ip },
          body: JSON.stringify({ email: `${crypto.randomUUID()}@betrieb.test` }),
        })
      ).status;
    const stati: number[] = [];
    for (let i = 0; i < 21; i++) stati.push(await von("203.0.113.9"));
    expect(stati.slice(0, 20).every((s) => s === 202)).toBe(true);
    expect(stati[20]).toBe(429);
    expect(await von("203.0.113.42")).toBe(202);
  });

  it("Angriff: a stranger asking for mails does not end a link an owner handed over", async () => {
    const w = await mitMail();
    const anna = await w.server.eingeladen(w.jonas, "inhaber", "anna");
    const { token } = await w.link({ ...anna, betriebId: w.jonas.betriebId }, w.jonas.nutzerId);
    await w.vergessen("weber@betrieb.test");
    await w.fertig();
    expect((await w.lesen(token)).status).toBe(200);
    // using one ends both
    expect(await w.setzen(w.token())).toBe(200);
    expect(await w.setzen(token, "noch-ein-passwort-2")).toBe(404);
  });

  it("Angriff: Better Auth's own reset, which would write no link of the chain, stays off", async () => {
    const w = await mitMail();
    const antwort = await w.server.browser().anfrage("/api/auth/request-password-reset", {
      body: { email: "weber@betrieb.test", redirectTo: "/" },
    });
    expect(antwort.status).toBe(400);
    await w.fertig();
    expect(w.post).toEqual([]);
    expect(w.server.sqlite.query("SELECT id FROM verification").all()).toEqual([]);
  });

  it("works for an account of several businesses, each with a link of its chain", async () => {
    const w = await mitMail();
    await w.jonas.anfrage("/api/auth/organization/create", {
      body: { name: "Weber Zwei", slug: "zwei" },
    });
    await w.vergessen("weber@betrieb.test");
    await w.fertig();
    expect(await w.setzen(w.token())).toBe(200);
    expect(
      w.server.sqlite.query("SELECT betrieb_id FROM passwort_vorgaenge WHERE art = 'mail'").all(),
    ).toHaveLength(2);
  });

  it("says when the instance sends no mail, and logs a failed one without the address", async () => {
    const ohne = await weber();
    const gast = ohne.server.browser();
    expect(await json(await gast.anfrage("/api/v1/anmeldung"))).toEqual({
      registrierung: true,
      mail: false,
    });
    const mit = await mitMail();
    expect(await json(await mit.server.browser().anfrage("/api/v1/anmeldung"))).toEqual({
      registrierung: true,
      mail: true,
    });
    const abgelehnt = await gast.anfrage("/api/v1/passwort-vergessen", {
      body: { email: "weber@betrieb.test" },
    });
    expect(abgelehnt.status).toBe(409);

    const zeilen: string[] = [];
    const w = await weber({ mail: async () => ({ ok: false }), log: (z) => zeilen.push(z) });
    await w.server
      .browser()
      .anfrage("/api/v1/passwort-vergessen", { body: { email: "weber@betrieb.test" } });
    await new Promise((weiter) => setTimeout(weiter, 20));
    expect(zeilen.at(-1)).toBe('{"msg":"password mail failed"}');
  });
});
