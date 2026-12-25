import {
  beginnInBerlin,
  istTag,
  plusTage,
  type Tag,
  tagInBerlin,
  wochenbeginn,
} from "@soll/arbeitszeit";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { darf } from "../auth/rollen.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import {
  aenderungenIn,
  lueckenVon,
  mitAufzeichnungen,
  modellAm,
  modellZuordnen,
  nachtragen,
  signaturPruefen,
  stempelAendern,
  stempelEntfernen,
  stempeln,
  tagLesen,
  wocheJetzt,
} from "../modules/arbeitszeit/index.ts";
import { mitgliederAm, mitgliedschaftVon, namenVon } from "../modules/mitglieder/index.ts";
import { inhaltSicht, siehtGesundheit } from "./abwesenheit-sicht.ts";
import { betriebHeute } from "./betrieb-heute.ts";
import { type Anfrage, recht } from "./kontext.ts";
import { geraeteRouten, offlineRouten, signaturFehler, signiertSchema } from "./offline.ts";
import { antwort, art, koerper, kontextVon, zeitpunkt } from "./stempel-antwort.ts";

/** A change by hand always says why */
const grund = z.string().trim().min(1).max(500);
const id = z.string().min(1).max(100);

// No `nutzerId` and no instant: a person stamps only for themselves, and the server's clock counts;
// a device that signs its stamps sends its number and signature along
export const stempelSchema = z
  .object({ art, geraetZeitpunkt: zeitpunkt.optional(), geraet: signiertSchema.optional() })
  .strict();
export const nachtragSchema = z.object({ nutzerId: id.optional(), art, zeitpunkt, grund }).strict();
export const aenderungSchema = z.object({ art, zeitpunkt, grund }).strict();
export const entfernenSchema = z.object({ grund }).strict();
export const zuordnungSchema = z
  .object({ modellId: id, gueltigAb: z.string().refine(istTag).optional() })
  .strict();
export const tagSchema = z
  .object({ datum: z.string().refine(istTag).optional(), nutzerId: id.optional() })
  .strict();
export const wocheSchema = z
  .object({ tag: z.string().refine(istTag).optional(), nutzerId: id.optional() })
  .strict();

type Person =
  | { ok: true; nutzerId: string }
  | { ok: false; status: 403 | 404; fehler: "keine_berechtigung" | "unbekannt" };

/**
 * The person a call is about: oneself, or a member of the business who stamps, for whoever may;
 * external staff and devices do not stamp here. Whoever may see all times also reads the past
 * stamps and absences of someone who left or no longer stamps.
 */
export const person = (
  db: Db,
  c: Context<Anfrage>,
  nutzerId: string | undefined,
  benoetigt: "zeiten:alle" | "zeiten:korrigieren",
): Person => {
  const ziel = nutzerId ?? c.get("nutzerId");
  if (ziel === c.get("nutzerId")) return { ok: true, nutzerId: ziel };
  if (!darf(c.get("rolle"), benoetigt))
    return { ok: false, status: 403, fehler: "keine_berechtigung" };
  const mitglied = mitgliedschaftVon(db, c.get("betriebId"), ziel);
  const stempelt = mitglied !== undefined && darf(mitglied.rolle, "stempeln");
  // the records stay readable two years (§ 16 Abs. 2 ArbZG), also after a person left or no
  // longer stamps; adding stamps stays for members who stamp
  const frueher =
    benoetigt === "zeiten:alle" && mitAufzeichnungen(db, c.get("betriebId"), ziel).length > 0;
  if (!stempelt && !frueher) return { ok: false, status: 404, fehler: "unbekannt" };
  return { ok: true, nutzerId: ziel };
};

/**
 * Who stamps reads their own days; so does whoever has records in the business but no longer stamps
 * (e.g. now external staff), read-only (Art. 15 DSGVO; docs/anmeldung.md, "die eigenen Daten")
 */
export const liestEigene = (db: Db, c: Context<Anfrage>) =>
  darf(c.get("rolle"), "stempeln") ||
  mitAufzeichnungen(db, c.get("betriebId"), c.get("nutzerId")).length > 0;

/**
 * The days from `von` to `bis` with a change by hand, so the month and the week mark them
 * (DESIGN.md, "Kontrolle sichtbar machen")
 */
export const geaenderteTage = (db: Db, betriebId: string, nutzerId: string, von: Tag, bis: Tag) =>
  [
    ...new Set(
      aenderungenIn(
        db,
        betriebId,
        nutzerId,
        beginnInBerlin(von),
        beginnInBerlin(plusTage(bis, 1)),
      ).flatMap((aenderung) =>
        [aenderung.vorher, aenderung.nachher].flatMap((stempel) =>
          stempel === null ? [] : [tagInBerlin(stempel.zeitpunkt)],
        ),
      ),
    ),
  ]
    .filter((tag) => tag >= von && tag <= bis)
    .sort();

/**
 * The week of a person from Monday (#139): its days' records and findings as the month shows them,
 * sickness only as „abwesend“ for whoever may not see it (Art. 9 DSGVO), each day's Soll and the sums
 */
const wocheAntwort = (
  db: Db,
  c: Context<Anfrage>,
  nutzerId: string,
  tag: string,
  jetzt: number,
) => {
  const woche = wocheJetzt(db, c.get("betriebId"), nutzerId, wochenbeginn(tag), jetzt);
  const gesundheit = siehtGesundheit(c, nutzerId);
  const inWoche = new Set<string>(woche.tage.map((t) => t.tag));
  const inhalte = woche.inhalte.map((inhalt) => inhaltSicht(inhalt, gesundheit));
  const befunde = inhalte
    .flatMap((inhalt) => inhalt.befunde)
    .filter((befund) => befund.tage.some((t) => inWoche.has(t)));
  return {
    montag: woche.montag,
    nutzerId,
    name: namenVon(db, [nutzerId]).get(nutzerId) ?? "",
    aufzeichnungen: inhalte.flatMap((inhalt) => inhalt.tage).filter((t) => inWoche.has(t.tag)),
    // a finding over a period in both months of the week is the same finding once
    befunde: [...new Map(befunde.map((befund) => [JSON.stringify(befund), befund])).values()],
    tage: woche.tage,
    summen: woche.summen,
    nichtHinterlegt: woche.nichtHinterlegt,
    geaenderteTage: geaenderteTage(
      db,
      c.get("betriebId"),
      nutzerId,
      woche.montag,
      plusTage(woche.montag, 6),
    ),
  };
};

/** A day and a week of a person, the day with the names of who changed what */
const tagRouten = (db: Db, jetzt: () => number) =>
  new Hono<Anfrage>()
    // today in the business (#138): owner and planner, who keep the others' times
    .get("/heute", recht("zeiten:korrigieren"), async (c) =>
      c.json(await betriebHeute(db, c, jetzt())),
    )
    .get("/woche", (c) => {
      const eingabe = wocheSchema.safeParse(c.req.query());
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const wer = person(db, c, eingabe.data.nutzerId, "zeiten:alle");
      if (!wer.ok) return c.json({ fehler: wer.fehler }, wer.status);
      if (wer.nutzerId === c.get("nutzerId") && !liestEigene(db, c))
        return c.json({ fehler: "keine_berechtigung" }, 403);
      const tag = eingabe.data.tag ?? tagInBerlin(jetzt());
      return c.json(wocheAntwort(db, c, wer.nutzerId, tag, jetzt()));
    })
    .get("/tag", (c) => {
      const eingabe = tagSchema.safeParse(c.req.query());
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const wer = person(db, c, eingabe.data.nutzerId, "zeiten:alle");
      if (!wer.ok) return c.json({ fehler: wer.fehler }, wer.status);
      if (wer.nutzerId === c.get("nutzerId") && !liestEigene(db, c))
        return c.json({ fehler: "keine_berechtigung" }, 403);
      const ansicht = tagLesen(db, c.get("betriebId"), wer.nutzerId, eingabe.data.datum, jetzt());
      if (!ansicht) return c.json({ fehler: "ungueltig" }, 400);
      const namen = namenVon(db, [wer.nutzerId, ...ansicht.aenderungen.map((a) => a.von)]);
      return c.json({
        ...ansicht,
        // gaps in the numbers of the person's devices, for the person and whoever reads them
        luecken: lueckenVon(db, c.get("betriebId"), wer.nutzerId),
        nutzerId: wer.nutzerId,
        name: namen.get(wer.nutzerId) ?? "",
        aenderungen: ansicht.aenderungen.map((a) => ({ ...a, vonName: namen.get(a.von) ?? "" })),
      });
    });

/** Stamping live, adding, changing and removing stamps with a reason */
const stempelRouten = (db: Db, schreibDb: SchreibDb, jetzt: () => number) =>
  new Hono<Anfrage>()
    .use(recht("stempeln"))
    .post("/", async (c) => {
      const eingabe = await koerper(c, stempelSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const { art, geraetZeitpunkt, geraet } = eingabe.data;
      // a signed stamp names the device's time it signed (stempelNachricht)
      if (geraet && geraetZeitpunkt === undefined) return c.json({ fehler: "ungueltig" }, 400);
      if (geraet && geraetZeitpunkt !== undefined) {
        const eintrag = { geraetId: geraet.geraetId, nummer: geraet.nummer, art, geraetZeitpunkt };
        const geprueft = await signaturPruefen(
          db,
          c.get("betriebId"),
          c.get("nutzerId"),
          eintrag,
          geraet.signatur,
        );
        if (!geprueft.ok) return signaturFehler(c, geprueft.grund);
      }
      return antwort(
        c,
        stempeln(db, schreibDb, kontextVon(c, jetzt), {
          art,
          geraetZeitpunkt: geraetZeitpunkt ?? null,
          // a program with a personal access token, not the person in the app
          quelle: c.get("zugangId") === null ? "app" : "api",
          signiert: geraet,
        }),
      );
    })
    .route("/offline", offlineRouten(db, schreibDb, jetzt))
    .post("/nachtrag", async (c) => {
      const eingabe = await koerper(c, nachtragSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const wer = person(db, c, eingabe.data.nutzerId, "zeiten:korrigieren");
      if (!wer.ok) return c.json({ fehler: wer.fehler }, wer.status);
      const angaben = { ...eingabe.data, nutzerId: wer.nutzerId };
      return antwort(c, nachtragen(db, schreibDb, kontextVon(c, jetzt), angaben));
    })
    .patch("/:stempelId", async (c) => {
      const eingabe = await koerper(c, aenderungSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      return antwort(
        c,
        stempelAendern(db, schreibDb, kontextVon(c, jetzt), {
          ...eingabe.data,
          stempelId: c.req.param("stempelId"),
          fuerAndere: darf(c.get("rolle"), "zeiten:korrigieren"),
        }),
      );
    })
    .post("/:stempelId/entfernen", async (c) => {
      const eingabe = await koerper(c, entfernenSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      return antwort(
        c,
        stempelEntfernen(db, schreibDb, kontextVon(c, jetzt), {
          grund: eingabe.data.grund,
          stempelId: c.req.param("stempelId"),
          fuerAndere: darf(c.get("rolle"), "zeiten:korrigieren"),
        }),
      );
    });

/**
 * Whose times there are to see, by name: who stamps now, and marked `frueher` whoever left or no
 * longer stamps but has records
 */
const personenMitZeiten = (db: Db, betriebId: string, heute: Tag) => {
  const aktuell = mitgliederAm(db, betriebId, heute).filter(({ rolle }) => darf(rolle, "stempeln"));
  const dabei = new Set(aktuell.map(({ nutzerId }) => nutzerId));
  const frueher = mitAufzeichnungen(db, betriebId).filter((nutzerId) => !dabei.has(nutzerId));
  const namen = namenVon(db, frueher);
  return [
    ...aktuell.map(({ nutzerId, name }) => ({ nutzerId, name, frueher: false })),
    ...frueher
      .map((nutzerId) => ({ nutzerId, name: namen.get(nutzerId) ?? "", frueher: true }))
      .sort((a, b) => a.name.localeCompare(b.name, "de")),
  ].map((person) => ({
    ...person,
    rolle: mitgliedschaftVon(db, betriebId, person.nutzerId)?.rolle ?? null,
    modellId: modellAm(db, betriebId, person.nutzerId, heute)?.modellId ?? null,
  }));
};

/** The people whose times the caller may see, with their model today, and assigning a model */
const personenRouten = (db: Db, schreibDb: SchreibDb, jetzt: () => number) =>
  new Hono<Anfrage>()
    .get("/", recht("zeiten:alle"), (c) =>
      c.json({ personen: personenMitZeiten(db, c.get("betriebId"), tagInBerlin(jetzt())) }),
    )
    .put("/:nutzerId/modell", recht("modelle:zuordnen"), async (c) => {
      const eingabe = await koerper(c, zuordnungSchema);
      if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
      const nutzerId = c.req.param("nutzerId");
      if (!mitgliedschaftVon(db, c.get("betriebId"), nutzerId))
        return c.json({ fehler: "unbekannt" }, 404);
      const kontext = kontextVon(c, jetzt);
      const ergebnis = modellZuordnen(db, schreibDb, kontext, {
        nutzerId,
        modellId: eingabe.data.modellId,
        gueltigAb: eingabe.data.gueltigAb ?? tagInBerlin(kontext.jetzt),
      });
      if (!ergebnis.ok)
        return c.json({ fehler: ergebnis.grund }, ergebnis.grund === "abgeschlossen" ? 409 : 404);
      return c.json({ ok: true });
    });

/**
 * Stamping and the times of a day, below /api/v1/arbeitszeit: refused while the module is
 * off. A person stamps and reads for themselves; owner and planner read and correct others' times
 * with a reason, payroll reads them (rollen.ts).
 */
export const zeitRouten = (db: Db, schreibDb: SchreibDb, jetzt: () => number) =>
  new Hono<Anfrage>()
    .route("/", tagRouten(db, jetzt))
    .route("/stempelungen", stempelRouten(db, schreibDb, jetzt))
    .route("/geraete", geraeteRouten(db, schreibDb, jetzt))
    .route("/personen", personenRouten(db, schreibDb, jetzt));
