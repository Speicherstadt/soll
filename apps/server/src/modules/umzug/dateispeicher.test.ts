import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256Of } from "@speicherstadt/gobd-kern/dateispeicher";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dateispeicher } from "./index.ts";

// What Soll relies on in @speicherstadt/gobd-kern: the files on disk outlive every version of the package

let ordner: string;
beforeEach(async () => {
  ordner = await mkdtemp(join(tmpdir(), "soll-dateien-"));
});
afterEach(async () => {
  await rm(ordner, { recursive: true, force: true });
});

const inhalt = new TextEncoder().encode("Typ;Kennung;Person\nzeit;z-1;Sandra Kühn\n");

describe("the content-addressed file store", () => {
  it("keeps a file under its SHA-256 in a folder of its first two characters", async () => {
    const speicher = dateispeicher({ verzeichnis: () => ordner });
    const hash = await speicher.speichern(inhalt);
    expect(hash).toBe(sha256Of(inhalt));
    expect(speicher.pfad(hash)).toBe(join(ordner, hash.slice(0, 2), hash));
    expect(new Uint8Array(await readFile(speicher.pfad(hash)))).toEqual(inhalt);
  });

  it("gives the same hash for the same content and leaves the file there", async () => {
    const speicher = dateispeicher({ verzeichnis: () => ordner });
    const a = await speicher.speichern(inhalt);
    expect(await speicher.speichern(new Uint8Array(inhalt))).toBe(a);
    expect(new Uint8Array(await speicher.laden(a))).toEqual(inhalt);
  });

  it("finds a changed file when reading and replaces a damaged one when saving again", async () => {
    const speicher = dateispeicher({ verzeichnis: () => ordner });
    const hash = await speicher.speichern(inhalt);
    await writeFile(speicher.pfad(hash), "changed");
    await expect(speicher.laden(hash)).rejects.toThrow(`${hash} ist beschädigt`);
    expect(await speicher.pruefen(hash)).toBe("beschädigt");
    await speicher.speichern(inhalt);
    expect(await speicher.pruefen(hash)).toBe("ok");
    await rm(speicher.pfad(hash));
    expect(await speicher.pruefen(hash)).toBe("fehlt");
  });

  it("refuses anything but a SHA-256 in lower case, so no path leads out of the store", () => {
    const speicher = dateispeicher({ verzeichnis: () => ordner });
    expect(() => speicher.pfad("../../etc/passwd")).toThrow("Ungültiger Hash");
    expect(() => speicher.pfad("A".repeat(64))).toThrow("Ungültiger Hash");
  });

  it("removes a file, and once more without an error when it is already gone", async () => {
    const speicher = dateispeicher({ verzeichnis: () => ordner });
    const hash = await speicher.speichern(inhalt);
    await speicher.entfernen(hash);
    expect(await speicher.pruefen(hash)).toBe("fehlt");
    await expect(speicher.entfernen(hash)).resolves.toBeUndefined();
  });
});

describe("a store written by Soll 0.1.0, before the package", () => {
  // Path and bytes as Soll's own copy of the store (modules/umzug/dateispeicher.ts in v0.1.0) left
  // them on disk; the hash is checked with sha256sum
  const HASH = "84f8f4a629c0c21eaa67e148c8479bdd7b1a6fdb1016546c453b5e1fdf82c247";
  const BYTES = Buffer.from(
    "5479703b4b656e6e756e673b506572736f6e0d0a7a6569743b7a2d313b4ac3b6726720576569c39f0d0a",
    "hex",
  );
  const alterBestand = async () => {
    await mkdir(join(ordner, "84"));
    await writeFile(join(ordner, "84", HASH), BYTES);
    return dateispeicher({ verzeichnis: () => ordner });
  };

  it("is read under the same path with the same bytes", async () => {
    const speicher = await alterBestand();
    expect(speicher.pfad(HASH)).toBe(join(ordner, "84", HASH));
    expect(await speicher.pruefen(HASH)).toBe("ok");
    expect((await speicher.laden(HASH)).equals(BYTES)).toBe(true);
  });

  it("takes the same file again without a second copy, and removes it", async () => {
    const speicher = await alterBestand();
    expect(await speicher.speichern(BYTES)).toBe(HASH);
    expect(await readdir(ordner)).toEqual(["84"]);
    expect(await readdir(join(ordner, "84"))).toEqual([HASH]);
    await speicher.entfernen(HASH);
    expect(await speicher.pruefen(HASH)).toBe("fehlt");
  });
});
