import { PASSWORD_MAX, PASSWORD_MIN } from "@speicherstadt/auth-baseline";
import { Hono } from "hono";
import { z } from "zod";
import type { Auth } from "../auth/auth.ts";
import { darfEinladen, ROLLEN } from "../auth/rollen.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { betriebLesen } from "../modules/betrieb/index.ts";
import {
  einladungErstellen,
  einladungenErstellen,
  einladungFinden,
  einladungWiderrufen,
  type NeueEinladungMitToken,
  namenVon,
  offeneEinladungen,
} from "../modules/mitglieder/index.ts";
import { type Anfrage, nurSitzung, recht } from "./kontext.ts";
import { kontextVon } from "./stempel-antwort.ts";

export const einladenSchema = z
  .object({ rolle: z.enum(ROLLEN), name: z.string().trim().min(1).max(100) })
  .strict();

/** The people of the setup's list (S-303); as many as the CSV import reads at once */
export const listeSchema = z.object({ personen: z.array(einladenSchema).min(1).max(200) }).strict();

const STATUS = { unbekannt: 404, angenommen: 409, keine_berechtigung: 403 } as const;

/**
 * POST /api/v1/einladungen: an invitation link for the caller's business; POST …/liste: one link per
 * person of a list, all or none. GET: the open ones, never with their link, of which only the hash
 * is kept; DELETE /:einladungId revokes one (#180)
 */
export const einladungRouten = (db: Db, schreibDb: SchreibDb, url: string, jetzt: () => number) => {
  const alsLink = ({ einladung, token }: NeueEinladungMitToken) => ({
    einladungId: einladung.einladungId,
    name: einladung.name,
    rolle: einladung.rolle,
    link: `${url}/einladung/${token}`,
    gueltigBis: einladung.gueltigBis,
  });
  return new Hono<Anfrage>()
    .get("/", recht("mitglieder:einladen"), (c) => {
      const offen = offeneEinladungen(db, c.get("betriebId"), jetzt());
      const namen = namenVon(
        db,
        offen.map(({ erstelltVon }) => erstelltVon),
      );
      return c.json({
        einladungen: offen.map(({ einladungId, name, rolle, gueltigBis, erstelltVon }) => ({
          einladungId,
          name,
          rolle,
          gueltigBis,
          von: namen.get(erstelltVon) ?? "",
          widerrufbar: darfEinladen(c.get("rolle"), rolle),
        })),
      });
    })
    .delete("/:einladungId", recht("mitglieder:einladen"), nurSitzung, (c) => {
      const kontext = kontextVon(c, jetzt);
      const ergebnis = einladungWiderrufen(db, schreibDb, kontext, c.req.param("einladungId"));
      return ergebnis.ok
        ? c.body(null, 204)
        : c.json({ fehler: ergebnis.grund }, STATUS[ergebnis.grund]);
    })
    .post("/", recht("mitglieder:einladen"), nurSitzung, async (c) => {
      const eingabe = einladenSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      if (!darfEinladen(c.get("rolle"), eingabe.data.rolle))
        return c.json({ fehler: "keine_berechtigung" }, 403);
      const kontext = { betriebId: c.get("betriebId"), akteur: c.get("nutzerId"), jetzt: jetzt() };
      const { einladungId, link, gueltigBis } = alsLink(
        einladungErstellen(schreibDb, kontext, eingabe.data),
      );
      return c.json({ einladungId, link, gueltigBis }, 201);
    })
    .post("/liste", recht("mitglieder:einladen"), nurSitzung, async (c) => {
      const eingabe = listeSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      if (!eingabe.data.personen.every((p) => darfEinladen(c.get("rolle"), p.rolle)))
        return c.json({ fehler: "keine_berechtigung" }, 403);
      const kontext = { betriebId: c.get("betriebId"), akteur: c.get("nutzerId"), jetzt: jetzt() };
      const einladungen = einladungenErstellen(schreibDb, kontext, eingabe.data.personen);
      return c.json({ einladungen: einladungen.map(alsLink) }, 201);
    });
};

export const annehmenSchema = z
  .object({
    benutzername: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_.]{3,30}$/),
    passwort: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  })
  .strict();

/**
 * The public side of an invitation: what it is for, and accepting it with a username and password,
 * no e-mail address needed. The token in the path is the only key.
 */
export const oeffentlicheEinladungRouten = (db: Db, auth: Auth, jetzt: () => number) =>
  new Hono()
    .get("/:token", (c) => {
      const gefunden = einladungFinden(db, c.req.param("token"), jetzt());
      if (!gefunden.ok) return c.json({ fehler: gefunden.grund }, 404);
      const betrieb = betriebLesen(db, gefunden.einladung.betriebId);
      return c.json({
        betrieb: betrieb?.name ?? "",
        name: gefunden.einladung.name,
        rolle: gefunden.einladung.rolle,
      });
    })
    .post("/:token/annehmen", async (c) => {
      const gefunden = einladungFinden(db, c.req.param("token"), jetzt());
      if (!gefunden.ok) return c.json({ fehler: gefunden.grund }, 404);
      const eingabe = annehmenSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const { einladung } = gefunden;
      const konto = await auth.kontoAnlegen({
        benutzername: eingabe.data.benutzername,
        passwort: eingabe.data.passwort,
        name: einladung.name,
        einladungId: einladung.einladungId,
      });
      if (!konto.ok) return c.json({ fehler: konto.grund }, 409);
      const angenommen = auth.mitglieder.einladungAnnehmen(c.req.param("token"), konto.nutzerId);
      if (!angenommen.ok) return c.json({ fehler: angenommen.grund }, 404);
      return c.json({ nutzerId: konto.nutzerId }, 201);
    });
