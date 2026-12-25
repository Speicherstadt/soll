import { monatVon, type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { and, asc, eq } from "drizzle-orm";
import { darf } from "../../auth/rollen.ts";
import type { Db } from "../../db/oeffnen.ts";
import { auditGlieder, auditInhalte } from "../../db/schema.ts";
import {
  AKTIV,
  abgeschlosseneMonate,
  abwesenheitenIn,
  abwesenheitGesperrt,
  anpassungPruefen,
  type KontoFehler,
  neueGesperrt,
  stempelungenIn,
  uebernommeneKennungen,
  uebernommeneSalden,
} from "../arbeitszeit/index.ts";
import { zeilenId } from "../audit/index.ts";
import { modulAktiv } from "../betrieb/index.ts";
import { schichtenDerPerson, uebernommeneSchichten } from "../dienstplan/index.ts";
import { type MitgliedMitName, mitgliederMitNamen } from "../mitglieder/index.ts";
import {
  buchungUeberschneidet,
  type Kunde,
  kundenLesen,
  projekteLesen,
  taetigkeitenLesen,
  uebernommeneBuchungen,
} from "../projektzeit/index.ts";
import type { NeueAbwesenheit, NeuerSaldo, PlanGrund, Stand } from "./plan-typen.ts";

/*
 * What the plan of a takeover reads of the business now (BAULISTE.md S-701): members, modules, the
 * ids rows of the tool carry already, and per person the stamps, absences and closed months, each
 * loaded once when the plan first asks.
 */

/** The members whose times Soll records: who stamps (not a device) */
export const erfassteMitglieder = (db: Db, betriebId: string): MitgliedMitName[] =>
  mitgliederMitNamen(db, betriebId).filter((mitglied) => darf(mitglied.rolle, "stempeln"));

/** The members who book project time (S-602): external staff too, who do not stamp */
export const buchendeMitglieder = (db: Db, betriebId: string): MitgliedMitName[] =>
  mitgliederMitNamen(db, betriebId).filter((mitglied) => darf(mitglied.rolle, "projekte:lesen"));

/** Loads once per person */
const jePerson = <T>(laden: (nutzerId: string) => T) => {
  const geladen = new Map<string, T>();
  return (nutzerId: string): T => {
    if (!geladen.has(nutzerId)) geladen.set(nutzerId, laden(nutzerId));
    return geladen.get(nutzerId) as T;
  };
};

/** An absence there already; an open sickness reaches to today, as for a new entry (S-401) */
const vorhandeneAbwesenheiten = (db: Db, betriebId: string, nutzerId: string, heute: Tag) =>
  abwesenheitenIn(db, betriebId, {
    nutzerId,
    von: "0000-01-01",
    bis: "9999-12-31",
    status: AKTIV,
  }).map((a) => ({ art: a.art, von: a.von, bis: a.bis ?? (heute < a.von ? a.von : heute) }));

const alsGenehmigt = (neu: NeueAbwesenheit) => ({
  art: neu.art,
  von: neu.von,
  bis: neu.bis,
  ersterHalb: neu.ersterHalb,
  letzterHalb: neu.letzterHalb,
  status: "genehmigt" as const,
  bescheinigung: null,
  kind: null,
});

/**
 * The customer with the id it had when an import created it: connecting it with Haben replaces the
 * pair of source and id, and a second import would take it for a new one
 */
const mitHerkunft = (db: Db, kunde: Kunde, quelle: string): Kunde => {
  if (kunde.importId === null || kunde.externQuelle === quelle) return kunde;
  const erster = db
    .select({ inhalt: auditInhalte.inhalt })
    .from(auditGlieder)
    .innerJoin(
      auditInhalte,
      and(
        eq(auditInhalte.betriebId, auditGlieder.betriebId),
        eq(auditInhalte.seq, auditGlieder.seq),
      ),
    )
    .where(
      and(
        eq(auditGlieder.betriebId, kunde.betriebId),
        eq(auditGlieder.tabelle, "kunden"),
        eq(auditGlieder.zeile, zeilenId("kunden", kunde)),
      ),
    )
    .orderBy(asc(auditGlieder.seq))
    .limit(1)
    .get();
  const angelegt = erster && (JSON.parse(erster.inhalt) as Kunde);
  if (angelegt?.externQuelle !== quelle) return kunde;
  return { ...kunde, externQuelle: quelle, externId: angelegt.externId };
};

/** Customers, orders and activities of the business, and those of the tool by their id there */
const projektzeitVon = (db: Db, betriebId: string, quelle: string) => {
  const kunden = kundenLesen(db, betriebId).map((k) => mitHerkunft(db, k, quelle));
  const projekte = projekteLesen(db, betriebId);
  const taetigkeiten = taetigkeitenLesen(db, betriebId);
  const vonQuelle = <T extends { externQuelle: string | null; externId: string | null }>(
    zeilen: readonly T[],
    id: (zeile: T) => string,
  ) =>
    new Map(
      zeilen.flatMap((z) =>
        z.externQuelle === quelle && z.externId !== null ? [[z.externId, id(z)] as const] : [],
      ),
    );
  return {
    kunden: new Set(kunden.map((k) => k.kundeId)),
    projekte: new Set(projekte.map((p) => p.projektId)),
    uebernommeneKunden: vonQuelle(kunden, (k) => k.kundeId),
    uebernommeneProjekte: vonQuelle(projekte, (p) => p.projektId),
    taetigkeiten: new Set(taetigkeiten.map((t) => t.taetigkeitId)),
    uebernommeneTaetigkeiten: vonQuelle(taetigkeiten, (t) => t.taetigkeitId),
  };
};

/** The start balances of the tool by their id there, with the value of their account */
const gespeicherteSalden = (db: Db, betriebId: string, quelle: string) =>
  new Map(
    [...uebernommeneSalden(db, betriebId, quelle)].map(([id, z]) => [
      id,
      { nutzerId: z.nutzerId, monat: z.monat, wert: z.minuten ?? z.halbtage },
    ]),
  );

/**
 * Why a start balance of an import cannot be recorded, by the same rules as one by hand
 * (`anpassungPruefen`), named for the dry run (S-708)
 */
const saldoGrund = (
  db: Db,
  betriebId: string,
  jetzt: number,
  geschlossen: (nutzerId: string) => ReadonlySet<string>,
) => {
  const kontext = { betriebId, akteur: "", jetzt };
  return (saldo: NeuerSaldo, ab: Tag | null): PlanGrund | null => {
    const anpassung =
      saldo.art === "startsaldo"
        ? { art: saldo.art, monat: saldo.monat, minuten: saldo.wert, grund: "" }
        : { art: saldo.art, monat: saldo.monat, halbtage: saldo.wert, grund: "" };
    const fehler: KontoFehler | null = anpassungPruefen(db, kontext, saldo.nutzerId, anpassung, ab);
    if (fehler === null) return null;
    if (fehler === "vorhanden") return "saldo_vorhanden";
    if (fehler === "ungueltig")
      return saldo.monat > monatVon(tagInBerlin(jetzt)) ? "zukunft" : "vor_eintritt";
    const gesperrt = [...geschlossen(saldo.nutzerId)].some((monat) => monat <= saldo.monat);
    return gesperrt ? "monat_abgeschlossen" : "widerspruch";
  };
};

export const standLesen = (db: Db, betriebId: string, quelle: string, jetzt: number): Stand => {
  const heute = tagInBerlin(jetzt);
  const kennungen = uebernommeneKennungen(db, betriebId, quelle);
  const projektzeit = projektzeitVon(db, betriebId, quelle);
  const geschlossen = jePerson((nutzerId) => abgeschlosseneMonate(db, betriebId, nutzerId));
  return {
    jetzt,
    module: {
      arbeitszeit: modulAktiv(db, betriebId, "arbeitszeit"),
      projektzeit: modulAktiv(db, betriebId, "projektzeit"),
      dienstplan: modulAktiv(db, betriebId, "dienstplan"),
    },
    mitglieder: new Set(erfassteMitglieder(db, betriebId).map((m) => m.nutzerId)),
    bucher: new Set(buchendeMitglieder(db, betriebId).map((m) => m.nutzerId)),
    vorhanden: {
      stempelungen: kennungen.stempelungen,
      abwesenheiten: kennungen.abwesenheiten,
      kunden: projektzeit.uebernommeneKunden,
      projekte: projektzeit.uebernommeneProjekte,
      taetigkeiten: projektzeit.uebernommeneTaetigkeiten,
      buchungen: uebernommeneBuchungen(db, betriebId, quelle),
      salden: gespeicherteSalden(db, betriebId, quelle),
      schichten: uebernommeneSchichten(db, betriebId, quelle),
    },
    buchungUeberschneidet: (nutzerId, spanne) =>
      buchungUeberschneidet(db, betriebId, nutzerId, spanne),
    kunden: projektzeit.kunden,
    projekte: projektzeit.projekte,
    taetigkeiten: projektzeit.taetigkeiten,
    geschlossen,
    saldoPruefen: saldoGrund(db, betriebId, jetzt, geschlossen),
    stempelVon: jePerson((nutzerId) =>
      stempelungenIn(db, betriebId, nutzerId, 0, Number.MAX_SAFE_INTEGER),
    ),
    stempelGesperrt: (nutzerId, neue) => neueGesperrt(db, betriebId, nutzerId, neue),
    schichtenVon: jePerson((nutzerId) => schichtenDerPerson(db, betriebId, nutzerId)),
    abwesenheitenVon: jePerson((nutzerId) =>
      vorhandeneAbwesenheiten(db, betriebId, nutzerId, heute),
    ),
    abwesenheitGesperrt: (nutzerId, neu) =>
      abwesenheitGesperrt(db, betriebId, nutzerId, {
        vorher: null,
        nachher: alsGenehmigt(neu),
        heute,
      }),
    neueId: () => crypto.randomUUID(),
  };
};
