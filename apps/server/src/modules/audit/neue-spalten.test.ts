import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { migrationen } from "../../db/migrationen.gen.ts";
import { testDatenbank } from "../../db/test-db.ts";
import { GENESIS, gliedHash, kanonisch, sha256 } from "./hash.ts";
import { kettePruefen, schreiben } from "./index.ts";
import { kettenTabellen, NEUE_SPALTEN } from "./tabellen.ts";

const weber = { betriebId: "weber", akteur: "jonas", jetzt: 1_790_000_000_000 };

/** The last migration of v0.1.0: databases in use have rows whose links know only its columns */
const ERSTES_RELEASE = "0034_projekt_farbe";

/** A model written before `urlaub_halbtage` existed: its link holds the content without it */
const altesModell = () => {
  const t = testDatenbank();
  schreiben(t.schreibDb, weber, (s) =>
    s.einfuegen("arbeitszeitmodelle", {
      betriebId: "weber",
      modellId: "m1",
      name: "Vollzeit",
      sollMinuten: "[480,480,480,480,480,0,0]",
      lohnArt: "monat",
      minijob: false,
      gueltigAb: "2026-01-01",
      angelegtAm: 1,
    }),
  );
  const { inhalt } = t.sqlite.query("SELECT inhalt FROM audit_inhalte").get() as { inhalt: string };
  const { urlaubHalbtage, ...damals } = JSON.parse(inhalt);
  expect(urlaubHalbtage).toBeNull();
  const text = kanonisch(damals);
  const inhaltHash = sha256(text);
  const hash = gliedHash(GENESIS, {
    ...{ betriebId: "weber", seq: 1, zeitpunkt: weber.jetzt, akteur: weber.akteur },
    ...{ tabelle: "arbeitszeitmodelle", zeile: '["m1"]', aktion: "einfuegen", inhaltHash },
  });
  t.sqlite.run("UPDATE audit_inhalte SET inhalt = ?", [text]);
  t.sqlite.run("UPDATE audit_glieder SET inhalt_hash = ?, hash = ?", [inhaltHash, hash]);
  t.sqlite.run("UPDATE audit_koepfe SET hash = ?", [hash]);
  return t;
};

const GEAENDERT = {
  art: "zeile",
  tabelle: "arbeitszeitmodelle",
  zeile: '["m1"]',
  grund: "geaendert",
};

describe("a column added after the row was written", () => {
  it("leaves the row as its link says while the column holds what the migration gave it", () => {
    expect(kettePruefen(altesModell().db, "weber")).toEqual([]);
  });

  it("still reports a value put there past the chain, and any other change", () => {
    const t = altesModell();
    t.sqlite.run("UPDATE arbeitszeitmodelle SET urlaub_halbtage = 40");
    expect(kettePruefen(t.db, "weber")).toEqual([GEAENDERT]);
    t.sqlite.run("UPDATE arbeitszeitmodelle SET urlaub_halbtage = NULL, name = 'Teilzeit'");
    expect(kettePruefen(t.db, "weber")).toEqual([GEAENDERT]);
  });

  it("still reports a value of the column that was removed past the chain", () => {
    const t = altesModell();
    schreiben(t.schreibDb, weber, (s) =>
      s.aendern(
        "arbeitszeitmodelle",
        { betriebId: "weber", modellId: "m1" },
        { urlaubHalbtage: 56 },
      ),
    );
    expect(kettePruefen(t.db, "weber")).toEqual([]);
    t.sqlite.run("UPDATE arbeitszeitmodelle SET urlaub_halbtage = NULL");
    expect(kettePruefen(t.db, "weber")).toEqual([GEAENDERT]);
  });

  it("is named in NEUE_SPALTEN for every migration since the first release", () => {
    const seit = migrationen.slice(migrationen.findIndex((x) => x.tag === ERSTES_RELEASE) + 1);
    const neu = seit.flatMap(({ sql }) =>
      [...sql.matchAll(/ALTER TABLE `(\w+)` ADD `(\w+)`/g)].map((t) => `${t[1]}.${t[2]}`),
    );
    const genannt = Object.entries(NEUE_SPALTEN).flatMap(([name, spalten]) => {
      const { tabelle } = kettenTabellen[name as keyof typeof kettenTabellen];
      const alle = getTableColumns(tabelle) as Record<string, { name: string }>;
      return Object.keys(spalten).map((s) => `${getTableConfig(tabelle).name}.${alle[s]?.name}`);
    });
    const inKette = new Set(
      Object.values(kettenTabellen).map(({ tabelle }) => getTableConfig(tabelle).name),
    );
    expect(neu.filter((x) => inKette.has(x.split(".")[0] ?? ""))).toEqual(genannt);
  });
});
