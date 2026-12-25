import { ersterTag, istMonat, istTag, letzterTag, type Monat } from "@soll/arbeitszeit";
import { monatText, type Stundenzettel, stundenzettelPdf } from "@soll/export";
import { type Context, Hono } from "hono";
import { z } from "zod";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import {
  auffaellig,
  gegeneintragAnlegen,
  type MonatStatus,
  monatAbschliessen,
  monatBestaetigen,
  monatStatus,
  ohneStempelnIm,
  type SchrittErgebnis,
  stundenzettelAus,
  tageswerteDesInhalts,
} from "../modules/arbeitszeit/index.ts";
import type { Kontext } from "../modules/audit/index.ts";
import { betriebLesen } from "../modules/betrieb/index.ts";
import { type Mailer, zustellbar } from "../modules/mail/index.ts";
import { adresseVon, namenVon } from "../modules/mitglieder/index.ts";
import { inhaltSicht, siehtGesundheit } from "./abwesenheit-sicht.ts";
import { type Anfrage, recht } from "./kontext.ts";
import { monatsuebersicht } from "./monat-uebersicht.ts";
import { koerper, kontextVon } from "./stempel-antwort.ts";
import { geaenderteTage, liestEigene, person } from "./zeiten.ts";

const monat = z.string().refine(istMonat);
const id = z.string().min(1).max(100);
const grund = z.string().trim().min(1).max(500);

export const lesenSchema = z.object({ monat, nutzerId: id.optional() }).strict();
export const bestaetigenSchema = z.object({ monat }).strict();
export const uebersichtSchema = z.object({ monat }).strict();
export const abschliessenSchema = z
  .object({
    monat,
    nutzerId: id,
    grund: grund.optional(),
    // one of several closed from the list (#213): refused if the month needs a look first
    gesammelt: z.literal(true).optional(),
  })
  .strict()
  // a reason belongs to one person's month, never to several
  .refine((wert) => !(wert.gesammelt && wert.grund !== undefined));
export const gegeneintragSchema = z
  .object({
    nutzerId: id,
    tag: z.string().refine(istTag),
    // whole minutes with a sign, at most a day; 0 changes nothing
    minuten: z
      .number()
      .int()
      .min(-24 * 60)
      .max(24 * 60)
      .refine((wert) => wert !== 0),
    grund,
  })
  .strict();

const STATUS = {
  monat_laeuft: 409,
  abgeschlossen: 409,
  offene_schicht: 409,
  bestaetigung_fehlt: 409,
  schicht_kann_weiterlaufen: 409,
} as const;

/** A month as the app shows it, with the names of who confirmed, closed and corrected */
const ansicht = (db: Db, c: Context<Anfrage>, nutzerId: string, status: MonatStatus) => {
  const betriebId = c.get("betriebId");
  const ids = [nutzerId, status.bestaetigung?.von, status.abschluss?.von].filter(
    (wert): wert is string => wert !== undefined,
  );
  const namen = namenVon(db, ids);
  const gesundheit = siehtGesundheit(c, nutzerId);
  return {
    ...status,
    // sickness only as „abwesend“ for whoever may not see it (Art. 9 DSGVO, S-401)
    inhalt: inhaltSicht(status.inhalt, gesundheit),
    /** each day's Soll, holiday and credit by R-33, computed now and no part of the content (#183) */
    tageswerte: tageswerteDesInhalts(db, betriebId, status.inhalt),
    nutzerId,
    /** an owner who does not stamp (#141) and did not: nothing to confirm or close */
    ohneStempeln:
      status.inhalt.tage.every((tag) => tag.stempel.length === 0) &&
      status.abschluss === null &&
      status.ausgesondert === null &&
      ohneStempelnIm(db, betriebId, status.monat).has(nutzerId),
    /** whether the month is the caller's own: only they confirm it */
    eigen: nutzerId === c.get("nutzerId"),
    name: namen.get(nutzerId) ?? "",
    bestaetigung: status.bestaetigung && {
      ...status.bestaetigung,
      vonName: namen.get(status.bestaetigung.von) ?? "",
    },
    abschluss: status.abschluss && {
      ...status.abschluss,
      inhalt: inhaltSicht(status.abschluss.inhalt, gesundheit),
      vonName: namen.get(status.abschluss.von) ?? "",
    },
    geaenderteTage: geaenderteTage(
      db,
      betriebId,
      nutzerId,
      ersterTag(status.monat),
      letzterTag(status.monat),
    ),
  };
};

/** Where a person checks their Prüfwert: the check page of the app, for this business */
export const pruefseiteVon = (url: string, betriebId: string) =>
  `${url}/pruefen?betrieb=${encodeURIComponent(betriebId)}`;

const zettelVon = (
  db: Db,
  c: Context<Anfrage>,
  nutzerId: string,
  status: MonatStatus,
  url: string,
  jetzt: number,
): Stundenzettel => {
  const ids = [nutzerId, status.bestaetigung?.von, status.abschluss?.von].filter(
    (wert): wert is string => wert !== undefined,
  );
  const namen = namenVon(db, ids);
  return stundenzettelAus(status, {
    betrieb: betriebLesen(db, c.get("betriebId"))?.name ?? "",
    person: namen.get(nutzerId) ?? "",
    name: (wer) => namen.get(wer) ?? "",
    pruefseite: pruefseiteVon(url, c.get("betriebId")),
    jetzt,
    gesundheit: siehtGesundheit(c, nutzerId),
    tageswerte: tageswerteDesInhalts(db, c.get("betriebId"), status.inhalt),
  });
};

const schrittAntwort = (
  db: Db,
  c: Context<Anfrage>,
  nutzerId: string,
  ergebnis: SchrittErgebnis,
) =>
  ergebnis.ok
    ? c.json(ansicht(db, c, nutzerId, ergebnis.status), 201)
    : c.json({ fehler: ergebnis.grund }, STATUS[ergebnis.grund]);

export type MailStatus = "gesendet" | "fehler" | "keine_adresse" | "nicht_eingerichtet";

/** The time sheet to the person by mail once the month is closed; the result says what happened */
const zettelSenden = async (
  db: Db,
  mail: Mailer | null,
  nutzerId: string,
  zettel: Stundenzettel,
): Promise<MailStatus> => {
  if (mail === null) return "nicht_eingerichtet";
  const an = adresseVon(db, nutzerId);
  if (!zustellbar(an)) return "keine_adresse";
  const pdf = await stundenzettelPdf(zettel);
  const ergebnis = await mail({
    an,
    betreff: `Dein Stundenzettel ${monatText(zettel.monat)} · ${zettel.betrieb}`,
    text: [
      `Hallo ${zettel.person},`,
      "",
      `dein Monat ${monatText(zettel.monat)} bei ${zettel.betrieb} ist abgeschlossen. Im Anhang ist dein Stundenzettel.`,
      "",
      `Prüfwert: ${zettel.pruefwert ?? ""}`,
      "",
      "Bewahre ihn auf. Auf der Prüfseite siehst du jederzeit, ob sich an diesem Monat etwas geändert hat:",
      zettel.pruefseite,
      "",
    ].join("\n"),
    anhang: { name: `stundenzettel-${zettel.monat}.pdf`, inhalt: pdf, typ: "application/pdf" },
  });
  return ergebnis.ok ? "gesendet" : "fehler";
};

/**
 * Closing a month, below /api/v1/arbeitszeit/monat (S-306): reading a month and its time sheet as
 * the day view allows, everyone's state for owner and planner (#213), confirming one's own month,
 * closing by the owner, counter-entries to closed months by owner and planner.
 */
export const monatRouten = (
  db: Db,
  schreibDb: SchreibDb,
  jetzt: () => number,
  optionen: { url: string; mail: Mailer | null },
) => {
  /** The month a call reads: oneself, or a person whose times the caller may see */
  const lesbar = (c: Context<Anfrage>) => {
    const eingabe = lesenSchema.safeParse(c.req.query());
    if (!eingabe.success) return { ok: false as const, status: 400 as const, fehler: "ungueltig" };
    const wer = person(db, c, eingabe.data.nutzerId, "zeiten:alle");
    if (!wer.ok) return { ok: false as const, status: wer.status, fehler: wer.fehler };
    if (wer.nutzerId === c.get("nutzerId") && !liestEigene(db, c))
      return { ok: false as const, status: 403 as const, fehler: "keine_berechtigung" };
    const status = monatStatus(db, c.get("betriebId"), wer.nutzerId, eingabe.data.monat, jetzt());
    return { ok: true as const, nutzerId: wer.nutzerId, status };
  };

  /** An open month with a finding is closed on its own only, also if the list showed it without */
  const brauchtBlick = ({ betriebId, jetzt: am }: Kontext, nutzerId: string, von: Monat) => {
    const status = monatStatus(db, betriebId, nutzerId, von, am);
    return status.abschluss === null && status.ausgesondert === null && auffaellig(status);
  };

  return (
    new Hono<Anfrage>()
      .get("/", (c) => {
        const gelesen = lesbar(c);
        if (!gelesen.ok) return c.json({ fehler: gelesen.fehler }, gelesen.status);
        return c.json(ansicht(db, c, gelesen.nutzerId, gelesen.status));
      })
      // the state of everyone's month (#213): owner and planner, who follow the closing up
      .get("/uebersicht", recht("zeiten:korrigieren"), async (c) => {
        const eingabe = uebersichtSchema.safeParse(c.req.query());
        if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
        return c.json(await monatsuebersicht(db, c, eingabe.data.monat, jetzt()));
      })
      .get("/stundenzettel", async (c) => {
        const gelesen = lesbar(c);
        if (!gelesen.ok) return c.json({ fehler: gelesen.fehler }, gelesen.status);
        // the content is gone after the retention period (S-901): no sheet to make from it
        if (gelesen.status.ausgesondert) return c.json({ fehler: "ausgesondert" }, 410);
        const zettel = zettelVon(db, c, gelesen.nutzerId, gelesen.status, optionen.url, jetzt());
        const pdf = await stundenzettelPdf(zettel);
        return c.body(pdf.slice().buffer, 200, {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="stundenzettel-${zettel.monat}.pdf"`,
        });
      })
      .post("/bestaetigen", recht("stempeln"), async (c) => {
        const eingabe = await koerper(c, bestaetigenSchema);
        if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
        const ergebnis = monatBestaetigen(db, schreibDb, kontextVon(c, jetzt), eingabe.data.monat);
        return schrittAntwort(db, c, c.get("nutzerId"), ergebnis);
      })
      .post("/abschliessen", recht("monat:abschliessen"), async (c) => {
        const eingabe = await koerper(c, abschliessenSchema);
        if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
        const wer = person(db, c, eingabe.data.nutzerId, "zeiten:alle");
        if (!wer.ok) return c.json({ fehler: wer.fehler }, wer.status);
        const kontext = kontextVon(c, jetzt);
        if (eingabe.data.gesammelt && brauchtBlick(kontext, wer.nutzerId, eingabe.data.monat))
          return c.json({ fehler: "auffaellig" }, 409);
        const ergebnis = monatAbschliessen(db, schreibDb, kontext, {
          nutzerId: wer.nutzerId,
          monat: eingabe.data.monat,
          grund: eingabe.data.grund ?? null,
        });
        if (!ergebnis.ok)
          return c.json({ fehler: ergebnis.grund, ab: ergebnis.ab }, STATUS[ergebnis.grund]);
        const zettel = zettelVon(db, c, wer.nutzerId, ergebnis.status, optionen.url, kontext.jetzt);
        const mail = await zettelSenden(db, optionen.mail, wer.nutzerId, zettel);
        return c.json({ ...ansicht(db, c, wer.nutzerId, ergebnis.status), mail }, 201);
      })
      .post("/gegeneintrag", recht("zeiten:korrigieren"), async (c) => {
        const eingabe = await koerper(c, gegeneintragSchema);
        if (!eingabe.success) return c.json({ fehler: "ungueltig" }, 400);
        const wer = person(db, c, eingabe.data.nutzerId, "zeiten:alle");
        if (!wer.ok) return c.json({ fehler: wer.fehler }, wer.status);
        const ergebnis = gegeneintragAnlegen(db, schreibDb, kontextVon(c, jetzt), {
          ...eingabe.data,
          nutzerId: wer.nutzerId,
        });
        if (!ergebnis.ok) return c.json({ fehler: ergebnis.grund }, 409);
        return c.json({ korrekturId: ergebnis.korrekturId }, 201);
      })
  );
};
