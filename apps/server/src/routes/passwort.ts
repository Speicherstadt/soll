import { PASSWORD_MAX, PASSWORD_MIN } from "@speicherstadt/auth-baseline";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import type { Auth } from "../auth/auth.ts";
import { CLIENT_IP_HEADER } from "../auth/client-ip.ts";
import type { LogSink } from "../log.ts";
import type { Mailer } from "../modules/mail/index.ts";
import { ratenGrenze } from "../modules/zugaenge/index.ts";
import { type Anfrage, nurSitzung } from "./kontext.ts";
import { koerper } from "./stempel-antwort.ts";

const neuesPasswort = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);
const bisherigesPasswort = z.string().min(1).max(PASSWORD_MAX);

export const aendernSchema = z.object({ bisher: bisherigesPasswort, neu: neuesPasswort }).strict();
export const passkeySchema = z.object({ passwort: bisherigesPasswort }).strict();
export const setzenSchema = z.object({ passwort: neuesPasswort }).strict();
export const vergessenSchema = z.object({ email: z.email().max(254) }).strict();

const MINUTE = 60_000;
/** Wrong guesses at the current password from a session left open */
const VERSUCHE_JE_MINUTE = 5;
/** As many calls as the baseline of the sign-in routes allows an address */
const AUFRUFE_JE_MINUTE = 20;
/** Mails for one mailbox in an hour: beyond it the answer is the same and nothing is sent */
const MAILS_JE_STUNDE = 3;

/** Set by the server from the connection, never by the caller (auth/client-ip.ts) */
export const jeAdresse = (jetzt: () => number, aufrufe = AUFRUFE_JE_MINUTE): MiddlewareHandler => {
  const grenze = ratenGrenze(aufrufe, MINUTE);
  return async (c, next) => {
    const frei = grenze(c.req.header(CLIENT_IP_HEADER) ?? "", jetzt());
    if (!frei.ok) {
      c.header("retry-after", String(frei.wartenSekunden));
      return c.json({ fehler: "zu_viele" }, 429);
    }
    await next();
  };
};

/**
 * The person of a request that carries the current password: at most five a minute, one count for
 * everything that asks for it, or each route would give another five guesses
 */
export const passwortVersuche = (auth: Auth, jetzt: () => number) => {
  const grenze = ratenGrenze(VERSUCHE_JE_MINUTE, MINUTE);
  return async (c: Context) => {
    const sitzung = await auth.sitzung(c.req.raw.headers);
    if (!sitzung)
      return { ok: false, antwort: c.json({ fehler: "nicht_angemeldet" }, 401) } as const;
    const frei = grenze(sitzung.nutzerId, jetzt());
    if (frei.ok) return { ok: true, sitzung } as const;
    c.header("retry-after", String(frei.wartenSekunden));
    return { ok: false, antwort: c.json({ fehler: "zu_viele" }, 429) } as const;
  };
};
export type PasswortVersuche = ReturnType<typeof passwortVersuche>;

/** POST /api/v1/konto/passwort: one's own password, with the current one; never with an API token */
export const kontoRouten = (auth: Auth, versuche: PasswortVersuche) =>
  new Hono<Anfrage>().post("/passwort", nurSitzung, async (c) => {
    const eingabe = await koerper(c, aendernSchema);
    if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
    const versuch = await versuche(c);
    if (!versuch.ok) return versuch.antwort;
    const geaendert = await auth.passwort.aendern(versuch.sitzung, eingabe.data);
    return geaendert ? c.json({ ok: true }) : c.json({ fehler: "passwort_falsch" }, 403);
  });

/** The public page of a link: whose sign-in it is for, and the new password. The token is the key. */
export const passwortLinkRouten = (auth: Auth, jetzt: () => number) =>
  new Hono()
    .use(jeAdresse(jetzt))
    .get("/:token", (c) => {
      const anmeldename = auth.passwort.anmeldename(c.req.param("token"));
      return anmeldename === null
        ? c.json({ fehler: "link_ungueltig" }, 404)
        : c.json({ anmeldename });
    })
    .post("/:token", async (c) => {
      const eingabe = await koerper(c, setzenSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const gesetzt = await auth.passwort.mitLinkSetzen(
        c.req.param("token"),
        eingabe.data.passwort,
      );
      return gesetzt ? c.json({ ok: true }) : c.json({ fehler: "link_ungueltig" }, 404);
    });

/** Mail is German, as every mail of Soll (docs/erinnerungen.md) */
const nachricht = (link: string) => ({
  betreff: "Neues Passwort für Soll",
  text: [
    "Hallo,",
    "für dein Konto bei Soll wurde ein neues Passwort angefragt. Mit diesem Link legst du es fest; er gilt eine Stunde und nur einmal:",
    link,
    "Warst du das nicht, musst du nichts tun: Dein Passwort bleibt, wie es ist.",
  ].join("\n\n"),
});

/**
 * "Forgot password", public: asking for a link (GET /api/v1/anmeldung says whether this instance
 * sends mail). The answer is given before anything is looked up, so neither its text nor its time tells whether an account
 * exists; the lookup and the mail follow afterwards.
 */
export const passwortVergessenRouten = (
  auth: Auth,
  jetzt: () => number,
  { url, mail, log }: { url: string; mail: Mailer | null; log: LogSink },
) => {
  const jePostfach = ratenGrenze(MAILS_JE_STUNDE, 60 * MINUTE);
  const senden = async (mailer: Mailer, email: string) => {
    if (!jePostfach(email.toLowerCase(), jetzt()).ok) return;
    const link = auth.passwort.mailLink(email);
    if (!link) return;
    const antwort = await mailer({ an: link.an, ...nachricht(`${url}/passwort/${link.token}`) });
    if (!antwort.ok) log(JSON.stringify({ msg: "password mail failed" }));
  };
  return new Hono().post("/", jeAdresse(jetzt), async (c) => {
    if (!mail) return c.json({ fehler: "keine_mail" }, 409);
    const eingabe = await koerper(c, vergessenSchema);
    if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
    setTimeout(() => {
      senden(mail, eingabe.data.email).catch(() =>
        log(JSON.stringify({ msg: "password mail failed" })),
      );
    }, 0);
    return c.json({ ok: true }, 202);
  });
};
