import { istTag, type Tag } from "@soll/arbeitszeit";
import { kundenzettelPdf, type ProjektzeitZeile, projektzeitCsv } from "@soll/export";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { darf } from "../auth/rollen.ts";
import type { Db } from "../db/oeffnen.ts";
import { auswertungJePersonSeit, betriebLesen } from "../modules/betrieb/index.ts";
import {
  type Auswertung,
  type AuswertungZeile,
  auswertungLesen,
  bucht,
  type Filter,
  kundeLesen,
  STAENDE,
} from "../modules/projektzeit/index.ts";
import { type Anfrage, recht } from "./kontext.ts";
import { ungueltig } from "./projektzeit-gemeinsam.ts";
import { spanneGilt } from "./stundennachweise.ts";

const id = z.string().min(1).optional();

export const abfrageSchema = z
  .object({
    von: z.string().refine(istTag),
    bis: z.string().refine(istTag),
    kundeId: id,
    projektId: id,
    taetigkeitId: id,
    nutzerId: id,
    stand: z.enum(STAENDE).optional(),
  })
  .strict()
  .refine(spanneGilt);

type Fehler = { ok: false; fehler: string; status: 403 | 422 };

/**
 * Whose bookings the caller sees: whoever keeps the orders everyone's, one person only while the
 * business shows numbers per person (§ 87 Abs. 1 Nr. 6 BetrVG); anyone else their own only
 */
const filterVon = (
  db: Db,
  c: Context<Anfrage>,
  werte: z.infer<typeof abfrageSchema>,
): { ok: true; filter: Filter; mitGeld: boolean } | Fehler => {
  const filter = { ...werte, von: werte.von as Tag, bis: werte.bis as Tag };
  const eigene = c.get("nutzerId");
  if (!darf(c.get("rolle"), "projekte:verwalten")) {
    if (werte.nutzerId !== undefined && werte.nutzerId !== eigene)
      return { ok: false, fehler: "keine_berechtigung", status: 403 };
    return { ok: true, filter: { ...filter, nutzerId: eigene }, mitGeld: false };
  }
  if (werte.nutzerId === undefined) return { ok: true, filter, mitGeld: true };
  const betrieb = betriebLesen(db, c.get("betriebId"));
  if (!betrieb || auswertungJePersonSeit(db, betrieb) === null)
    return { ok: false, fehler: "auswertung_aus", status: 403 };
  if (!bucht(db, c.get("betriebId"), werte.nutzerId))
    return { ok: false, fehler: "person_unbekannt", status: 422 };
  return { ok: true, filter, mitGeld: true };
};

/** The evaluation the query asks for, or the answer that refuses it */
const auswerten = (db: Db, c: Context<Anfrage>) => {
  const eingabe = abfrageSchema.safeParse(c.req.query());
  if (!eingabe.success) return { ok: false as const, antwort: ungueltig(c) };
  const wahl = filterVon(db, c, eingabe.data);
  if (!wahl.ok)
    return { ok: false as const, antwort: c.json({ fehler: wahl.fehler }, wahl.status) };
  const auswertung = auswertungLesen(db, c.get("betriebId"), wahl.filter, wahl.mitGeld);
  return { ok: true as const, auswertung, filter: wahl.filter, mitGeld: wahl.mitGeld };
};

/** A row for the files: names only, without the ids; time without an order is internal, never billed */
const fuerDatei = (zeile: AuswertungZeile): ProjektzeitZeile => ({
  ...zeile,
  person: zeile.person.name,
  kunde: zeile.kunde && { name: zeile.kunde.name, nummer: zeile.kunde.nummer },
  auftrag: zeile.auftrag && { name: zeile.auftrag.name, nummer: zeile.auftrag.nummer },
  taetigkeit: zeile.taetigkeit.name,
  abrechenbar: zeile.auftrag !== null && zeile.taetigkeit.abrechenbar,
});

const dateiName = (art: string, a: Auswertung, endung: string) =>
  `attachment; filename="${art}-${a.von}-bis-${a.bis}.${endung}"`;

/**
 * The evaluation of project time below /api/v1/projektzeit/auswertung (#140): the finished bookings
 * of a span, filtered, as JSON, CSV or a time sheet for one customer as PDF; money only for owner
 * and planner, never in the PDF
 */
export const auswertungRouten = (db: Db) =>
  new Hono<Anfrage>()
    .use(recht("projekte:lesen"))
    .get("/", (c) => {
      const a = auswerten(db, c);
      return a.ok ? c.json(a.auswertung) : a.antwort;
    })
    .get("/csv", (c) => {
      const a = auswerten(db, c);
      if (!a.ok) return a.antwort;
      return c.body(projektzeitCsv(a.auswertung.buchungen.map(fuerDatei), a.mitGeld), 200, {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": dateiName("projektzeit", a.auswertung, "csv"),
      });
    })
    .get("/pdf", async (c) => {
      const a = auswerten(db, c);
      if (!a.ok) return a.antwort;
      const { kundeId } = a.filter;
      if (kundeId === undefined) return c.json({ fehler: "kunde_fehlt" }, 422);
      const kunde = kundeLesen(db, c.get("betriebId"), kundeId);
      if (!kunde) return c.json({ fehler: "unbekannt" }, 404);
      const pdf = await kundenzettelPdf({
        betrieb: betriebLesen(db, c.get("betriebId"))?.name ?? "",
        kunde: { name: kunde.name, nummer: kunde.nummer },
        von: a.auswertung.von,
        bis: a.auswertung.bis,
        zeilen: a.auswertung.buchungen.map(fuerDatei),
      });
      return c.body(pdf.slice().buffer, 200, {
        "content-type": "application/pdf",
        "content-disposition": dateiName("stundenzettel", a.auswertung, "pdf"),
      });
    });
