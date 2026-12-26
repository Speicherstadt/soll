import { istMonat, plusTage, type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { DATEV_FORMAT, type Fehlend, POSTENARTEN } from "@soll/export";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { istBeschaeftigt, rollenVon } from "../auth/rollen.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { nochAbzurechnen } from "../modules/arbeitszeit/index.ts";
import { datevDatei, einstellungenLesen, einstellungenSetzen } from "../modules/datev/index.ts";
import { mitgliederAm, namenVon } from "../modules/mitglieder/index.ts";
import { type Anfrage, recht } from "./kontext.ts";

/** A number of a given form, or null (or empty) for "nicht hinterlegt" */
const nummer = (format: RegExp) =>
  z
    .string()
    .trim()
    .transform((wert) => (wert === "" ? null : wert))
    .refine((wert) => wert === null || format.test(wert))
    .nullable();

/** A wage type per item; an item left out is "nicht hinterlegt" */
const lohnartenSchema = z.partialRecord(
  z.enum(POSTENARTEN),
  z.string().trim().regex(DATEV_FORMAT.lohnart),
);

export const einstellungenSchema = z
  .object({
    beraterNr: nummer(DATEV_FORMAT.beraterNr),
    mandantenNr: nummer(DATEV_FORMAT.mandantenNr),
    lohnarten: lohnartenSchema,
    personalnummern: z.record(z.string().min(1).max(100), nummer(DATEV_FORMAT.personalnummer)),
  })
  .strict();

export const exportSchema = z
  .object({ monat: z.string().refine(istMonat), ziel: z.enum(["lodas", "lug"]) })
  .strict();

/**
 * Who may be on the payroll: the owner and who works for the business, no device or external, and
 * whoever left with a closed month or overtime paid out, which payroll still needs their number for
 */
const personenVon = (
  db: Db,
  betriebId: string,
  personalnummern: Readonly<Record<string, string>>,
  jetzt: number,
) => {
  const mitglieder = mitgliederAm(db, betriebId, tagInBerlin(jetzt));
  const dabei = new Set(mitglieder.map((m) => m.nutzerId));
  const gegangen = nochAbzurechnen(db, betriebId).filter((id) => !dabei.has(id));
  const namen = namenVon(db, gegangen);
  return [
    ...mitglieder
      .filter((m) => istBeschaeftigt(m.rolle) || rollenVon(m.rolle).includes("inhaber"))
      .map((m) => ({ nutzerId: m.nutzerId, name: m.name })),
    ...gegangen.map((nutzerId) => ({ nutzerId, name: namen.get(nutzerId) ?? "" })),
  ].map((p) => ({ ...p, personalnummer: personalnummern[p.nutzerId] ?? null }));
};

const ansicht = (db: Db, betriebId: string, jetzt: number) => {
  const einstellungen = einstellungenLesen(db, betriebId);
  return {
    beraterNr: einstellungen.beraterNr,
    mandantenNr: einstellungen.mandantenNr,
    lohnarten: einstellungen.lohnarten,
    postenarten: POSTENARTEN,
    personen: personenVon(db, betriebId, einstellungen.personalnummern, jetzt),
  };
};

/** What is missing, with the names of the persons it concerns, so the app can say who */
const mitNamen = (db: Db, fehlend: readonly Fehlend[]) => {
  const namen = namenVon(
    db,
    fehlend.flatMap((f) => ("nutzerId" in f ? [f.nutzerId] : [])),
  );
  return fehlend.map((f) => ("nutzerId" in f ? { ...f, name: namen.get(f.nutzerId) ?? "" } : f));
};

/** Sorted days as periods without a gap */
const zeitraeumeAus = (tage: readonly Tag[]): { von: Tag; bis: Tag }[] =>
  tage
    .filter((tag) => !tage.includes(plusTage(tag, -1)))
    .map((von) => ({
      von,
      bis: tage.find((tag) => tag >= von && !tage.includes(plusTage(tag, 1))) ?? von,
    }));

/**
 * Headers of a file, as percent-encoded JSON: the names of who has records in the month but no model
 * of whose payout is not in it; the names with the days, as periods to keep the header short, whose
 * absences are not in it and whose hours on a day of sickness were corrected
 */
const hinweisKoepfe = (db: Db, h: Omit<ReturnType<typeof datevDatei>, "ergebnis">) => {
  const ids = [
    ...h.ohneModell,
    ...h.ohneAuszahlung,
    ...h.ohneAbwesenheit,
    ...h.krankKorrigiert,
  ].map((a) => (typeof a === "string" ? a : a.nutzerId));
  const namen = namenVon(db, ids);
  const name = (id: string) => namen.get(id) ?? "";
  const mitZeitraeumen = (p: { nutzerId: string; tage: Tag[] }) => ({
    name: name(p.nutzerId),
    zeitraeume: zeitraeumeAus(p.tage),
  });
  const koepfe: [string, unknown[]][] = [
    ["x-soll-ohne-modell", h.ohneModell.map(name)],
    ["x-soll-ohne-auszahlung", h.ohneAuszahlung.map(name)],
    ["x-soll-ohne-abwesenheit", h.ohneAbwesenheit.map(mitZeitraeumen)],
    ["x-soll-krank-korrigiert", h.krankKorrigiert.map(mitZeitraeumen)],
  ];
  return Object.fromEntries(
    koepfe
      .filter(([, liste]) => liste.length > 0)
      .map(([kopf, liste]) => [kopf, encodeURIComponent(JSON.stringify(liste))]),
  );
};

const kontextVon = (c: Context<Anfrage>, jetzt: () => number) => ({
  betriebId: c.get("betriebId"),
  akteur: c.get("nutzerId"),
  jetzt: jetzt(),
});

/**
 * The DATEV payroll export below /api/v1/arbeitszeit/datev, refused while working time is
 * off: the mapping and the file of a closed month, for the owner and the payroll office.
 */
export const datevRouten = (db: Db, schreibDb: SchreibDb, jetzt: () => number) =>
  new Hono<Anfrage>()
    .use(recht("lohn:datev"))
    .get("/", (c) => c.json(ansicht(db, c.get("betriebId"), jetzt())))
    .put("/", async (c) => {
      const eingabe = einstellungenSchema.safeParse(await c.req.json().catch(() => null));
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const ergebnis = einstellungenSetzen(db, schreibDb, kontextVon(c, jetzt), eingabe.data);
      if (!ergebnis.ok)
        return c.json({ fehler: ergebnis.grund }, ergebnis.grund === "unbekannt" ? 404 : 409);
      return c.json(ansicht(db, c.get("betriebId"), jetzt()));
    })
    .get("/export", (c) => {
      const eingabe = exportSchema.safeParse(c.req.query());
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const { monat, ziel } = eingabe.data;
      const heute = tagInBerlin(jetzt());
      const { ergebnis, ...hinweise } = datevDatei(db, c.get("betriebId"), monat, ziel, heute);
      if (!ergebnis.ok)
        return c.json({ fehler: "nicht_hinterlegt", fehlend: mitNamen(db, ergebnis.fehlend) }, 409);
      const { dateiname, bytes } = ergebnis.datei;
      return new Response(bytes, {
        headers: {
          "content-type": "text/plain; charset=windows-1252",
          "content-disposition": `attachment; filename="${dateiname}"`,
          ...hinweisKoepfe(db, hinweise),
        },
      });
    });
