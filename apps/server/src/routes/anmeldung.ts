import { Hono } from "hono";
import type { Auth } from "../auth/auth.ts";

/**
 * GET /api/v1/anmeldung: what the public pages around the sign-in may offer someone without a
 * session; nothing about any account
 */
export const anmeldungRouten = (auth: Auth, mail: boolean) =>
  new Hono().get("/", (c) => c.json({ registrierung: auth.registrierbar(), mail }));
