import { Hono } from "hono";
import type { Auth } from "../auth/auth.ts";

/** GET /api/v1/anmeldung: what the sign-in page may offer someone without a session */
export const anmeldungRouten = (auth: Auth) =>
  new Hono().get("/", (c) => c.json({ registrierung: auth.registrierbar() }));
