import { Hono } from "hono";
import type { Auth } from "../auth/auth.ts";
import type { Db } from "../db/oeffnen.ts";
import { mitgliederMitNamen } from "../modules/mitglieder/index.ts";
import { type Anfrage, nurSitzung, recht } from "./kontext.ts";
import { kontextVon } from "./stempel-antwort.ts";

/**
 * GET /api/v1/mitglieder: the business's people with name and role, for inviting after the setup
 * (#152); without e-mail addresses, which Better Auth's list-members would hand out.
 * POST /api/v1/mitglieder/:nutzerId/passwortlink: a link to reset a member's password, for the owner
 * (#208); never with an API token, which would otherwise open every account of the business
 */
export const mitgliederRouten = (db: Db, auth: Auth, url: string, jetzt: () => number) =>
  new Hono<Anfrage>()
    .get("/", recht("mitglieder:lesen"), (c) =>
      c.json({ mitglieder: mitgliederMitNamen(db, c.get("betriebId")) }),
    )
    .post("/:nutzerId/passwortlink", recht("mitglieder:passwort"), nurSitzung, (c) => {
      const ergebnis = auth.passwort.inhaberLink(kontextVon(c, jetzt), c.req.param("nutzerId"));
      if (!ergebnis.ok)
        return c.json({ fehler: ergebnis.grund }, ergebnis.grund === "unbekannt" ? 404 : 409);
      const { token, gueltigBis } = ergebnis;
      return c.json({ link: `${url}/passwort/${token}`, gueltigBis }, 201);
    });
