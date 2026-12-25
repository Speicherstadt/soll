import { Hono } from "hono";
import { z } from "zod";
import type { Auth } from "../auth/auth.ts";
import { passkeyName } from "../auth/passkeys.ts";
import { type Anfrage, nurSitzung } from "./kontext.ts";
import { type PasswortVersuche, passkeySchema } from "./passwort.ts";
import { koerper } from "./stempel-antwort.ts";

export const nameSchema = z.object({ name: passkeyName }).strict();

/**
 * One's own passkeys, below /api/v1/konto/passkeys (#211), never with an API token. Adding begins
 * here with the password and ends at Better Auth (/api/auth/passkey/verify-registration), which
 * takes only a ceremony begun here, in the same session, within five minutes.
 */
export const passkeyRouten = (auth: Auth, versuche: PasswortVersuche) =>
  new Hono<Anfrage>()
    .use(nurSitzung)
    .get("/", (c) => c.json({ passkeys: auth.passkeys.liste(c.get("nutzerId")) }))
    .post("/optionen", async (c) => {
      const eingabe = await koerper(c, passkeySchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const versuch = await versuche(c);
      if (!versuch.ok) return versuch.antwort;
      if (!(await auth.passwort.stimmt(c.get("nutzerId"), eingabe.data.passwort)))
        return c.json({ fehler: "passwort_falsch" }, 403);
      // checking takes a while, and a new password in the meantime has ended the session
      if (!(await auth.sitzung(c.req.raw.headers)))
        return c.json({ fehler: "nicht_angemeldet" }, 401);
      const { optionen, headers } = await auth.passkeys.optionen(
        c.req.raw.headers,
        c.get("nutzerId"),
      );
      for (const cookie of headers.getSetCookie()) c.header("set-cookie", cookie, { append: true });
      return c.json(optionen);
    })
    .patch("/:passkeyId", async (c) => {
      const eingabe = await koerper(c, nameSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const { nutzerId } = c.var;
      return auth.passkeys.umbenennen(nutzerId, c.req.param("passkeyId"), eingabe.data.name)
        ? c.json({ ok: true })
        : c.json({ fehler: "unbekannt" }, 404);
    })
    .delete("/:passkeyId", (c) =>
      auth.passkeys.entfernen(c.get("nutzerId"), c.req.param("passkeyId"))
        ? c.json({ ok: true })
        : c.json({ fehler: "unbekannt" }, 404),
    );
