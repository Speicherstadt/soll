import { describe, expect, it } from "vitest";
import { parseBetriebsEnv, parseEnv } from "./env.ts";

const KEY = Buffer.alloc(32, 7).toString("base64");

describe("parseEnv", () => {
  it("fills in the defaults", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY })).toMatchObject({
      port: 8200,
      host: "0.0.0.0",
      version: "0.0.0",
      dataDir: "data",
      url: "http://localhost:8200",
    });
  });

  it("reads the port as a number", () => {
    expect(parseEnv({ SOLL_PORT: "28200", SOLL_SECRET_KEY: KEY }).port).toBe(28200);
  });

  it("takes new accounts unless SOLL_REGISTRIERUNG is zu, and refuses a typo", () => {
    const offen = (wert?: string) =>
      parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_REGISTRIERUNG: wert }).registrierungOffen;
    expect([offen(), offen("offen"), offen("zu")]).toEqual([true, true, false]);
    expect(() => offen("nein")).toThrow(/SOLL_REGISTRIERUNG/);
  });

  it("refuses a port out of range", () => {
    expect(() => parseEnv({ SOLL_PORT: "70000", SOLL_SECRET_KEY: KEY })).toThrow();
  });

  it("decodes SOLL_SECRET_KEY into 32 bytes", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY }).geheimerSchluessel).toEqual(
      new Uint8Array(32).fill(7),
    );
  });

  it("drops a trailing slash of SOLL_URL, so invitation links have no double slash", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_URL: "https://soll.example/" }).url).toBe(
      "https://soll.example",
    );
  });

  it("refuses to start without SOLL_SECRET_KEY", () => {
    expect(() => parseEnv({})).toThrow(/SOLL_SECRET_KEY/);
  });

  it("refuses a key of another length or not in base64", () => {
    expect(() => parseEnv({ SOLL_SECRET_KEY: Buffer.alloc(16).toString("base64") })).toThrow(
      /32 bytes/,
    );
    expect(() => parseEnv({ SOLL_SECRET_KEY: "kein-schluessel!" })).toThrow(/32 bytes/);
  });

  it("backs up daily only when SOLL_BACKUP_KEEP says how many to keep", () => {
    const behalten = (wert?: string) =>
      parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_BACKUP_KEEP: wert }).sicherungenBehalten;
    expect(behalten()).toBeNull();
    expect(behalten("14")).toBe(14);
    for (const wert of ["", "0", "-1", "1.5", "viele", "10000"])
      expect(() => behalten(wert)).toThrow(/SOLL_BACKUP_KEEP must be/);
  });

  it("reads SMTP for mail only with a sender, and none without both", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY }).smtp).toBeNull();
    expect(
      parseEnv({
        SOLL_SECRET_KEY: KEY,
        SOLL_SMTP_URL: "smtps://soll:geheim@mail.betrieb.test:465",
        SOLL_MAIL_VON: "Soll <soll@betrieb.test>",
      }).smtp,
    ).toEqual({
      url: "smtps://soll:geheim@mail.betrieb.test:465",
      von: "Soll <soll@betrieb.test>",
    });
    expect(() =>
      parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_SMTP_URL: "smtp://mail.betrieb.test:25" }),
    ).toThrow(/SOLL_SMTP_URL and SOLL_MAIL_VON/);
    expect(() =>
      parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_SMTP_URL: "http://x.test", SOLL_MAIL_VON: "a@b.test" }),
    ).toThrow();
    expect(() =>
      parseEnv({
        SOLL_SECRET_KEY: KEY,
        SOLL_SMTP_URL: "smtps://mail.betrieb.test:465?tls=no",
        SOLL_MAIL_VON: "a@b.test",
      }),
    ).toThrow(/SOLL_SMTP_URL/);
    for (const ohneHost of [
      "smtp://",
      "smtp:///pfad",
      "smtp://?tls=no",
      "smtp:mail.betrieb.test",
    ]) {
      expect(
        () =>
          parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_SMTP_URL: ohneHost, SOLL_MAIL_VON: "a@b.test" }),
        ohneHost,
      ).toThrow(/SOLL_SMTP_URL/);
    }
  });
});

describe("SOLL_WEB_DIR", () => {
  it("is null unless set, then the directory of the web build", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY }).webDir).toBeNull();
    expect(parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_WEB_DIR: "/app/web" }).webDir).toBe("/app/web");
  });
});

describe("SOLL_IMPORT_ALLOWED_ORIGINS", () => {
  it("allows no origin unless set, then the origins of the list (S-705)", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY }).importErlaubt).toEqual(new Set());
    expect(
      parseEnv({
        SOLL_SECRET_KEY: KEY,
        SOLL_IMPORT_ALLOWED_ORIGINS: "https://kimai.intern/pfad, http://192.168.1.5:8001",
      }).importErlaubt,
    ).toEqual(new Set(["https://kimai.intern", "http://192.168.1.5:8001"]));
  });
});

describe("SOLL_TRUSTED_PROXIES", () => {
  it("defaults to empty, parses valid entries, and refuses invalid ones", () => {
    expect(parseEnv({ SOLL_SECRET_KEY: KEY }).trustedProxies).toEqual([]);
    expect(
      parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_TRUSTED_PROXIES: "127.0.0.1, 10.0.0.0/8" })
        .trustedProxies,
    ).toEqual(["127.0.0.1", "10.0.0.0/8"]);
    expect(() => parseEnv({ SOLL_SECRET_KEY: KEY, SOLL_TRUSTED_PROXIES: "invalid-proxy" })).toThrow(
      /SOLL_TRUSTED_PROXIES/,
    );
  });
});

describe("parseBetriebsEnv", () => {
  it("reads port, data directory and address without SOLL_SECRET_KEY", () => {
    expect(parseBetriebsEnv({})).toEqual({
      port: 8200,
      dataDir: "data",
      url: "http://localhost:8200",
    });
    expect(
      parseBetriebsEnv({
        SOLL_PORT: "8300",
        SOLL_DATA_DIR: "/data",
        SOLL_URL: "https://soll.test/",
      }),
    ).toEqual({ port: 8300, dataDir: "/data", url: "https://soll.test" });
  });
});
