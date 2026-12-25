import { istTag, tagInBerlin } from "@soll/arbeitszeit";
import { type Context, Hono } from "hono";
import { z } from "zod";
import type { Auth } from "../auth/auth.ts";
import type { Aufrufer, MitgliedErgebnis } from "../auth/mitglieder.ts";
import { darf, darfEinladen, ROLLEN, rollenVon } from "../auth/rollen.ts";
import type { Db } from "../db/oeffnen.ts";
import {
  benutzernamenIn,
  istDabei,
  mitgliederMitNamen,
  stempelausnahmeAm,
} from "../modules/mitglieder/index.ts";
import { type Anfrage, nurSitzung, recht } from "./kontext.ts";
import { kontextVon } from "./stempel-antwort.ts";

/** Every role of a person; a device is paired, nobody turns into one */
export const rolleSchema = z.object({ rolle: z.enum(ROLLEN).exclude(["geraet"]) }).strict();
export const austrittSchema = z.object({ letzterTag: z.string().refine(istTag) }).strict();

const STATUS = {
  unbekannt: 404,
  keine_berechtigung: 403,
  letzter_inhaber: 409,
  nur_inhaber: 409,
} as const;

const antwort = (c: Context<Anfrage>, ergebnis: MitgliedErgebnis) =>
  ergebnis.ok ? c.body(null, 204) : c.json({ fehler: ergebnis.grund }, STATUS[ergebnis.grund]);

/**
 * The business's people: who left before today, last days, usernames and who does not stamp are for
 * the owner, who keeps them; `rolleAenderbar` says whether the caller may give the person another role
 */
const liste = (db: Db, c: Context<Anfrage>, jetzt: number) => {
  const betriebId = c.get("betriebId");
  const rolle = c.get("rolle");
  const verwaltet = darf(rolle, "mitglieder:rolle");
  const heute = tagInBerlin(jetzt);
  const benutzernamen = verwaltet ? benutzernamenIn(db, betriebId) : new Map<string, null>();
  return mitgliederMitNamen(db, betriebId)
    .map((mitglied) => ({ ...mitglied, dabei: istDabei(mitglied, heute) }))
    .filter(({ dabei }) => verwaltet || dabei)
    .map(({ dabei, ...mitglied }) => ({
      nutzerId: mitglied.nutzerId,
      name: mitglied.name,
      rolle: mitglied.rolle,
      letzterTag: verwaltet ? mitglied.letzterTag : null,
      ausgeschieden: !dabei,
      /** the day from which the person does not stamp (#141), null while they do */
      stempeltNichtAb: verwaltet
        ? (stempelausnahmeAm(db, betriebId, mitglied.nutzerId, heute)?.ab ?? null)
        : null,
      benutzername: benutzernamen.get(mitglied.nutzerId) ?? null,
      rolleAenderbar: dabei && rollenVon(mitglied.rolle).every((teil) => darfEinladen(rolle, teil)),
    }));
};

/**
 * GET /api/v1/mitglieder: the business's people with name and role, for inviting after the setup
 * (#152); without e-mail addresses, which Better Auth's list-members would hand out.
 * POST …/:nutzerId/passwortlink: a link to reset a member's password, for the owner (#208); PUT
 * …/rolle, PUT and DELETE …/austritt: another role, the last day and taking it back (#180); PUT and
 * DELETE …/stempelausnahme: an owner who does not stamp (#141). None of these with an API token,
 * which would otherwise open every account of the business
 */
export const mitgliederRouten = (db: Db, auth: Auth, url: string, jetzt: () => number) => {
  const aufrufer = (c: Context<Anfrage>): Aufrufer => ({
    ...kontextVon(c, jetzt),
    sitzungId: c.get("sitzungId"),
  });
  const { rolleAendern, austrittSetzen, austrittZuruecknehmen, stempeltNicht } = auth.mitglieder;
  return new Hono<Anfrage>()
    .get("/", recht("mitglieder:lesen"), (c) => c.json({ mitglieder: liste(db, c, jetzt()) }))
    .post("/:nutzerId/passwortlink", recht("mitglieder:passwort"), nurSitzung, (c) => {
      const ergebnis = auth.passwort.inhaberLink(kontextVon(c, jetzt), c.req.param("nutzerId"));
      if (!ergebnis.ok)
        return c.json({ fehler: ergebnis.grund }, ergebnis.grund === "unbekannt" ? 404 : 409);
      const { token, gueltigBis } = ergebnis;
      return c.json({ link: `${url}/passwort/${token}`, gueltigBis }, 201);
    })
    .put("/:nutzerId/rolle", recht("mitglieder:einladen"), nurSitzung, async (c) => {
      const eingabe = rolleSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      return antwort(c, rolleAendern(aufrufer(c), c.req.param("nutzerId"), eingabe.data.rolle));
    })
    .put("/:nutzerId/austritt", recht("mitglieder:rolle"), nurSitzung, async (c) => {
      const eingabe = austrittSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const { letzterTag } = eingabe.data;
      return antwort(c, austrittSetzen(aufrufer(c), c.req.param("nutzerId"), letzterTag));
    })
    .delete("/:nutzerId/austritt", recht("mitglieder:rolle"), nurSitzung, (c) =>
      antwort(c, austrittZuruecknehmen(aufrufer(c), c.req.param("nutzerId"))),
    )
    .put("/:nutzerId/stempelausnahme", recht("mitglieder:rolle"), nurSitzung, (c) =>
      antwort(c, stempeltNicht(aufrufer(c), c.req.param("nutzerId"), true)),
    )
    .delete("/:nutzerId/stempelausnahme", recht("mitglieder:rolle"), nurSitzung, (c) =>
      antwort(c, stempeltNicht(aufrufer(c), c.req.param("nutzerId"), false)),
    );
};
