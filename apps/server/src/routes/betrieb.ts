import { BRANCHEN, istTag, tagInBerlin } from "@soll/arbeitszeit";
import { Hono } from "hono";
import { z } from "zod";
import { darf } from "../auth/rollen.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import {
  auswertungJePersonSeit,
  betriebLesen,
  hinweisBestaetigen,
  hinweisVon,
  moduleSetzen,
  moduleVon,
  pruefeinstellungenSetzen,
  pruefeinstellungenVon,
} from "../modules/betrieb/index.ts";
import { namenVon, stempelausnahmeAm } from "../modules/mitglieder/index.ts";
import { type Anfrage, recht } from "./kontext.ts";

export const moduleSchema = z
  .object({
    arbeitszeit: z.boolean(),
    dienstplan: z.boolean(),
    projektzeit: z.boolean(),
    terminal: z.boolean(),
  })
  .partial()
  .strict();

/** The settings the rules read (S-502); null keeps the default of the law */
export const pruefungSchema = z
  .object({
    branche: z.enum(BRANCHEN).nullable(),
    // § 10 Abs. 1 Nr. 1 to 16 ArbZG
    sonntagsausnahme: z.number().int().min(1).max(16).nullable(),
    ausgleichszeitraum: z.enum(["sechs_monate", "24_wochen"]).nullable(),
    ausgleichBeginn: z.string().refine(istTag).nullable(),
  })
  .strict();

/** The caller's business, its modules and the settings of the rules */
export const betriebRouten = (db: Db, schreibDb: SchreibDb, jetzt: () => number) =>
  new Hono<Anfrage>()
    .get("/", recht("betrieb:lesen"), (c) => {
      const betrieb = betriebLesen(db, c.get("betriebId"));
      if (!betrieb) return c.json({ fehler: "kein_betrieb" }, 404);
      const nutzerId = c.get("nutzerId");
      return c.json({
        betriebId: betrieb.betriebId,
        // the person signed in: what the device keeps offline belongs to one person (S-305)
        nutzerId,
        nutzerName: namenVon(db, [nutzerId]).get(nutzerId) ?? "",
        name: betrieb.name,
        land: betrieb.land,
        eingerichtet: betrieb.eingerichtetAm !== null,
        // one's own role, so the app knows what to offer (the server checks it again on each call)
        rolle: c.get("rolle"),
        module: moduleVon(betrieb),
        // an owner who does not stamp (#141): Heute shows no stamp card
        stempeltNicht:
          stempelausnahmeAm(db, betrieb.betriebId, nutzerId, tagInBerlin(jetzt())) !== undefined,
        // what Soll changed by itself and tells the owner, who switches the modules (S-603)
        hinweis: darf(c.get("rolle"), "betrieb:module") ? hinweisVon(betrieb) : null,
        // the utilisation per person, switched on: every member sees since when (S-604, R-30)
        auswertungJePersonSeit: auswertungJePersonSeit(db, betrieb),
      });
    })
    .patch("/module", recht("betrieb:module"), async (c) => {
      const eingabe = moduleSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const kontext = { betriebId: c.get("betriebId"), akteur: c.get("nutzerId"), jetzt: jetzt() };
      const ergebnis = moduleSetzen(db, schreibDb, kontext, eingabe.data);
      if (!ergebnis.ok)
        return c.json({ fehler: ergebnis.grund }, ergebnis.grund === "kein_betrieb" ? 404 : 409);
      return c.json({ module: ergebnis.module });
    })
    .get("/pruefung", recht("betrieb:lesen"), (c) => {
      const betrieb = betriebLesen(db, c.get("betriebId"));
      if (!betrieb) return c.json({ fehler: "kein_betrieb" }, 404);
      return c.json(pruefeinstellungenVon(betrieb));
    })
    .put("/pruefung", recht("betrieb:einrichten"), async (c) => {
      const eingabe = pruefungSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      if (!betriebLesen(db, c.get("betriebId"))) return c.json({ fehler: "kein_betrieb" }, 404);
      const kontext = { betriebId: c.get("betriebId"), akteur: c.get("nutzerId"), jetzt: jetzt() };
      return c.json(pruefeinstellungenSetzen(schreibDb, kontext, eingabe.data));
    })
    .delete("/hinweis", recht("betrieb:module"), (c) => {
      const kontext = { betriebId: c.get("betriebId"), akteur: c.get("nutzerId"), jetzt: jetzt() };
      hinweisBestaetigen(db, schreibDb, kontext);
      return c.body(null, 204);
    });
