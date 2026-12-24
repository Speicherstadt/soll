import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { bestandPruefen, oeffneDatenbank } from "../../db/oeffnen.ts";
import { nachDemTest, temporaerOrdner } from "../../test-ordner.ts";
import {
  aufraeumen,
  sicherungsSchleife,
  sicherungstag,
  type TaeglichDeps,
  taeglichSichern,
} from "./taeglich.ts";

const MAIN = fileURLToPath(new URL("../../main.ts", import.meta.url));
/** 4:00 in Berlin (winter), after the hour of the backup */
const JETZT = Date.UTC(2026, 10, 20, 3, 0, 0);
const HEUTE = "soll-auto-2026-11-20T03-00-00Z.db";
const TAG = 86_400_000;

/** A live data directory with Weber Haustechnik, or with the empty database of a first start */
const instanz = (rest: Partial<TaeglichDeps> = {}, leer = false) => {
  const daten = temporaerOrdner("soll-taeglich-");
  const offen = oeffneDatenbank(join(daten, "soll.db"), JETZT);
  nachDemTest(() => offen.schliessen());
  if (!leer)
    offen.sqlite.run(
      "INSERT INTO betriebe (betrieb_id, name, angelegt_am, eingerichtet_am) VALUES ('weber', 'Weber Haustechnik', 1, 2)",
    );
  const ordner = join(daten, "backups");
  const deps: TaeglichDeps = {
    datenVerzeichnis: daten,
    behalten: 2,
    programm: [process.execPath, MAIN],
    ...rest,
  };
  return { daten, sqlite: offen.sqlite, ordner, deps, dateien: () => readdirSync(ordner).sort() };
};

/** A program in place of `soll` that runs `code`; `ziel` is the file it was asked to write */
const ersatz = (code: string) => {
  const pfad = join(temporaerOrdner("soll-ersatz-"), "ersatz.ts");
  writeFileSync(
    pfad,
    `import { writeFileSync } from "node:fs";\nconst ziel = process.argv[3];\n${code}`,
  );
  return [process.execPath, pfad];
};

const ablegen = (ordner: string, ...namen: string[]) => {
  mkdirSync(ordner, { recursive: true });
  for (const name of namen) writeFileSync(join(ordner, name), name);
};

describe("sicherungstag", () => {
  it("changes at 3:15 in Berlin, in winter and in summer", () => {
    expect(sicherungstag(Date.UTC(2026, 10, 20, 2, 14, 59))).toBe("2026-11-19");
    expect(sicherungstag(Date.UTC(2026, 10, 20, 2, 15))).toBe("2026-11-20");
    expect(sicherungstag(Date.UTC(2026, 6, 20, 1, 14, 59))).toBe("2026-07-19");
    expect(sicherungstag(Date.UTC(2026, 6, 20, 1, 15))).toBe("2026-07-20");
  });

  it("begins every day once, also when the clocks change (28 March and 31 October 2027)", () => {
    for (const mitte of [Date.UTC(2027, 2, 28), Date.UTC(2027, 9, 31)]) {
      const minuten = Array.from({ length: 4 * 1440 }, (_, i) =>
        sicherungstag(mitte - 2 * TAG + i * 60_000),
      );
      const wechsel = minuten.filter((tag, i) => i > 0 && tag !== minuten[i - 1]);
      expect(wechsel).toHaveLength(4);
      expect(new Set(wechsel).size).toBe(4);
    }
  });
});

describe("taeglichSichern", () => {
  it("writes a checked copy under its own name, with the operator's command", async () => {
    const { ordner, deps, dateien } = instanz();
    const ergebnis = await taeglichSichern(deps, JETZT);
    expect(ergebnis).toMatchObject({ art: "geschrieben", ziel: join(ordner, HEUTE) });
    expect(dateien()).toEqual([HEUTE]);
    expect(bestandPruefen(join(ordner, HEUTE))).toBe("soll");
  });

  it("writes none after a restart on the same day, and the next one from 3:15", async () => {
    const { deps, dateien } = instanz();
    await taeglichSichern(deps, JETZT);
    const morgen = Date.UTC(2026, 10, 21, 2, 14);
    expect(await taeglichSichern(deps, morgen)).toEqual({ art: "vorhanden" });
    expect((await taeglichSichern(deps, morgen + 60_000)).art).toBe("geschrieben");
    expect(dateien()).toHaveLength(2);
  });

  it("does not count a backup made by hand, a link or a directory as today's", async () => {
    const { ordner, deps } = instanz();
    ablegen(ordner, "soll-2026-11-20T02-30-00Z.db");
    symlinkSync(join(ordner, "fehlt"), join(ordner, "soll-auto-2026-11-20T02-31-00Z.db"));
    mkdirSync(join(ordner, "soll-auto-2026-11-20T02-32-00Z.db"));
    expect((await taeglichSichern(deps, JETZT)).art).toBe("geschrieben");
  });

  it("gives the command no secret", async () => {
    process.env.SOLL_TEST_GEHEIM = "geheim";
    nachDemTest(() => delete process.env.SOLL_TEST_GEHEIM);
    const { ordner, deps } = instanz({
      programm: ersatz('writeFileSync(ziel, Object.keys(process.env).join(" "));'),
    });
    await taeglichSichern(deps, JETZT);
    const namen = readFileSync(join(ordner, HEUTE), "utf8").split(" ");
    expect(namen).toContain("SOLL_DATA_DIR");
    expect(namen).not.toContain("SOLL_TEST_GEHEIM");
  });

  it("leaves no part behind when the command fails or is killed", async () => {
    for (const ende of [
      'console.error(JSON.stringify({ msg: "backup failed", grund: "kaputt" })); process.exit(1);',
      'process.kill(process.pid, "SIGKILL"); await Bun.sleep(10_000);',
    ]) {
      const { deps, dateien } = instanz({
        programm: ersatz(
          `for (const e of ["", "-journal"]) writeFileSync(ziel + e, "halb");${ende}`,
        ),
      });
      expect((await taeglichSichern(deps, JETZT)).art).toBe("fehlgeschlagen");
      expect(dateien()).toEqual([]);
    }
  });

  it("does not start when the disk has no room for the copy", async () => {
    const { deps, dateien } = instanz({ frei: async () => 1024 });
    expect(await taeglichSichern(deps, JETZT)).toEqual({
      art: "fehlgeschlagen",
      grund: "kein_platz",
    });
    expect(dateien()).toEqual([]);
  });

  it("does not call the database damaged when the disk fills up while it is written", async () => {
    // every write beyond 100 kB fails, as on a full disk; the database itself is intact
    const grenze = `trap '' XFSZ; ulimit -f 100; exec "$@"`;
    const { deps, dateien } = instanz({
      programm: ["/bin/bash", "-c", grenze, "soll", process.execPath, MAIN],
    });
    expect(await taeglichSichern(deps, JETZT)).toEqual({
      art: "fehlgeschlagen",
      grund: "nicht_schreibbar",
    });
    expect(dateien()).toEqual([]);
  });

  it("clears the part a crash left and does not take it for today's backup", async () => {
    const { ordner, deps, dateien } = instanz();
    const teil = "soll-auto-2026-11-20T02-20-00Z.db.teil";
    ablegen(ordner, teil, `${teil}-journal`, "notiz.teil");
    expect((await taeglichSichern(deps, JETZT)).art).toBe("geschrieben");
    expect(dateien()).toEqual(["notiz.teil", HEUTE]);
  });
});

describe("aufraeumen", () => {
  it("removes only the oldest of its own files", () => {
    const ordner = temporaerOrdner("soll-aufraeumen-");
    const fremd = [
      "soll-2020-01-01T03-15-00Z.db",
      "soll-auto-2020-01-01T03-15-00Z.db.bak",
      "soll-auto-2020-01-01.db",
      "soll-auto-2020-99-99T03-15-00Z.db",
      "vor-dem-update.db",
      "x-soll-auto-2020-01-01T03-15-00Z.db",
    ];
    ablegen(ordner, ...fremd, "soll-auto-2026-11-18T02-15-00Z.db");
    ablegen(ordner, "soll-auto-2026-11-19T02-15-00Z.db");
    instanz().sqlite.run("VACUUM INTO ?", [join(ordner, HEUTE)]);
    const unterordner = join(ordner, "soll-auto-2020-01-02T03-15-00Z.db");
    ablegen(unterordner, "soll-auto-2020-01-01T03-15-00Z.db");
    symlinkSync(
      join(ordner, "vor-dem-update.db"),
      join(ordner, "soll-auto-2020-01-03T03-15-00Z.db"),
    );
    const vorher = readdirSync(ordner);

    expect(aufraeumen(join(ordner, HEUTE), 2)).toBe(1);

    expect(readdirSync(ordner).sort()).toEqual(
      vorher.filter((name) => name !== "soll-auto-2026-11-18T02-15-00Z.db").sort(),
    );
    expect(readdirSync(unterordner)).toHaveLength(1);
  });

  it("keeps the new backup, also beside one a wrong clock dated later", () => {
    const ordner = temporaerOrdner("soll-aufraeumen-");
    ablegen(ordner, "soll-auto-2031-01-01T02-15-00Z.db");
    instanz().sqlite.run("VACUUM INTO ?", [join(ordner, HEUTE)]);
    aufraeumen(join(ordner, HEUTE), 1);
    expect(readdirSync(ordner)).toEqual([HEUTE]);
  });

  it("removes nothing for the backup of a database without a business set up", async () => {
    for (const angefangen of [false, true]) {
      const { sqlite, ordner, deps, dateien } = instanz({ behalten: 1 }, true);
      if (angefangen)
        sqlite.run(
          "INSERT INTO betriebe (betrieb_id, name, angelegt_am) VALUES ('neu', 'Halb eingerichtet', 1)",
        );
      const mitDaten = "soll-auto-2026-11-19T02-15-00Z.db";
      ablegen(ordner, mitDaten);
      expect((await taeglichSichern(deps, JETZT)).art).toBe("geschrieben");
      expect(aufraeumen(join(ordner, HEUTE), 1)).toBe(0);
      expect(dateien()).toEqual([mitDaten, HEUTE]);
    }
  });
});

describe("sicherungsSchleife", () => {
  const starten = (deps: TaeglichDeps, jetzt: () => number) => {
    const zeilen: Record<string, unknown>[] = [];
    const takt = { blickMs: 5, nachFehlerMs: 20 };
    nachDemTest(sicherungsSchleife(deps, jetzt, (zeile) => zeilen.push(JSON.parse(zeile)), takt));
    return zeilen;
  };

  it("backs up day after day and keeps the number asked for", async () => {
    const { deps, dateien } = instanz();
    let tag = 0;
    const zeilen = starten(deps, () => JETZT + tag * TAG);
    for (const anzahl of [1, 2, 3]) {
      await expect
        .poll(() => zeilen.filter((z) => z.msg === "backup written").length, { timeout: 20_000 })
        .toBe(anzahl);
      tag = anzahl < 3 ? anzahl : tag;
    }
    await expect.poll(() => zeilen.at(-1)).toEqual({ msg: "old backups removed", anzahl: 1 });
    expect(dateien()).toEqual([
      "soll-auto-2026-11-21T03-00-00Z.db",
      "soll-auto-2026-11-22T03-00-00Z.db",
    ]);
  }, 60_000);

  it("logs a failure, deletes nothing and tries again", async () => {
    const { ordner, deps, dateien } = instanz({
      behalten: 1,
      programm: ersatz('console.error(JSON.stringify({ grund: "kaputt" })); process.exit(1);'),
    });
    const alte = ["soll-auto-2026-11-18T02-15-00Z.db", "soll-auto-2026-11-19T02-15-00Z.db"];
    ablegen(ordner, ...alte);
    const zeilen = starten(deps, () => JETZT);
    await expect.poll(() => zeilen.length, { timeout: 20_000 }).toBeGreaterThan(1);
    expect(zeilen[0]).toEqual({ msg: "backup failed", grund: "kaputt" });
    expect(dateien()).toEqual(alte);
  }, 30_000);

  it("survives a program that cannot be started and a backup directory that is a file", async () => {
    const ohneProgramm = instanz({ programm: ["/gibt/es/nicht"] });
    const mitDatei = instanz();
    writeFileSync(mitDatei.ordner, "keine Sicherung");
    for (const { deps } of [ohneProgramm, mitDatei]) {
      const zeilen = starten(deps, () => JETZT);
      await expect.poll(() => zeilen[0]?.msg, { timeout: 20_000 }).toBe("backup failed");
    }
    expect(existsSync(mitDatei.ordner)).toBe(true);
  }, 30_000);
});
