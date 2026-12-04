import { Hono } from "hono";
import type { Db } from "../db/oeffnen.ts";
import { mitgliederMitNamen } from "../modules/mitglieder/index.ts";
import { type Anfrage, recht } from "./kontext.ts";

/**
 * GET /api/v1/mitglieder: the business's people with name and role, for inviting after the setup
 * (#152); without e-mail addresses, which Better Auth's list-members would hand out
 */
export const mitgliederRouten = (db: Db) =>
  new Hono<Anfrage>().get("/", recht("mitglieder:lesen"), (c) =>
    c.json({ mitglieder: mitgliederMitNamen(db, c.get("betriebId")) }),
  );
