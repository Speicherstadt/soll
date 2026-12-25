import { z } from "zod";
import { proxysLesen } from "./auth/client-ip.ts";
import { smtpTransportOptionen } from "./modules/mail/index.ts";
import { erlaubteUrspruenge } from "./modules/umzug/kimai-adresse.ts";

/** 32 random bytes in base64: the key of the encrypted columns and the secret of Better Auth */
const schluessel = z
  .string({
    error: "SOLL_SECRET_KEY is missing: 32 random bytes in base64 (openssl rand -base64 32)",
  })
  .refine(
    (wert) => /^[A-Za-z0-9+/]+={0,2}$/.test(wert) && Buffer.from(wert, "base64").length === 32,
    {
      message: "SOLL_SECRET_KEY must be 32 bytes in base64 (openssl rand -base64 32)",
    },
  );

/** What the commands next to the server need (backup, restore, health, password-link): no key */
const betriebsSchema = z.object({
  SOLL_PORT: z.coerce.number().int().min(1).max(65535).default(8200),
  SOLL_DATA_DIR: z.string().min(1).default("data"),
  // without a trailing slash: links are built as `${url}/einladung/…` and the passkey origin is the URL
  SOLL_URL: z
    .url()
    .default("http://localhost:8200")
    .transform((url) => url.replace(/\/+$/, "")),
});

/** The server's settings from the environment, checked with Zod at the boundary */
const envSchema = betriebsSchema
  .extend({
    SOLL_HOST: z.string().min(1).default("0.0.0.0"),
    SOLL_VERSION: z.string().min(1).default("0.0.0"),
    // the static build of apps/web (the image sets /app/web); unset, the server serves the API only
    SOLL_WEB_DIR: z.string().min(1).optional(),
    SOLL_SECRET_KEY: schluessel,
    // mail over SMTP (S-306): both or neither; the password in the URL stays in the environment
    SOLL_SMTP_URL: z
      .url({ protocol: /^smtps?$/ })
      .refine(
        (url) => {
          try {
            smtpTransportOptionen(url);
            return true;
          } catch {
            return false;
          }
        },
        {
          message:
            "SOLL_SMTP_URL is invalid (requires a host and valid encoding; smtps:// cannot use ?tls=no)",
        },
      )
      .optional(),
    SOLL_MAIL_VON: z.string().min(3).optional(),
    // Clockodo's API for imports (S-703); set only to point the tests at a stand-in
    SOLL_CLOCKODO_API: z
      .url({ protocol: /^https?$/ })
      .optional()
      .transform((url) => url?.replace(/\/+$/, "")),
    // Personio's API for imports (S-704); set only to point the tests at a stand-in
    SOLL_PERSONIO_API: z
      .url({ protocol: /^https?$/ })
      .optional()
      .transform((url) => url?.replace(/\/+$/, "")),
    // MOCO's API for imports; set only to point the tests at a stand-in
    SOLL_MOCO_API: z
      .url({ protocol: /^https?$/ })
      .optional()
      .transform((url) => url?.replace(/\/+$/, "")),
    // one stand-in for Papershift, Planday and Crewmeister (S-706); set only in the e2e tests
    SOLL_SCHICHTPLANER_API: z
      .url({ protocol: /^https?$/ })
      .optional()
      .transform((url) => url?.replace(/\/+$/, "")),
    // stand-ins for Toggl Track and Clockify (S-707); set only in the e2e tests
    SOLL_TOGGL_API: z
      .url({ protocol: /^https?$/ })
      .optional()
      .transform((url) => url?.replace(/\/+$/, "")),
    SOLL_CLOCKIFY_API: z
      .url({ protocol: /^https?$/ })
      .optional()
      .transform((url) => url?.replace(/\/+$/, "")),
    // origins an import or the link to Haben may call although http or private (S-705, S-606)
    SOLL_IMPORT_ALLOWED_ORIGINS: z.string().optional(),
    // who may create an account without an invitation; "zu" still lets an empty instance start
    SOLL_REGISTRIERUNG: z.enum(["offen", "zu"]).default("offen"),
    // the server backs up itself once a day and keeps this many; unset, it does not (#218)
    SOLL_BACKUP_KEEP: z
      .string()
      .regex(/^[1-9]\d{0,3}$/, {
        message: "SOLL_BACKUP_KEEP must be a whole number from 1 to 9999",
      })
      .transform(Number)
      .optional(),
    // reverse proxies whose X-Forwarded-For header is trusted (IPs or CIDRs, comma/space separated)
    SOLL_TRUSTED_PROXIES: z.string().optional(),
  })
  .refine((env) => (env.SOLL_SMTP_URL === undefined) === (env.SOLL_MAIL_VON === undefined), {
    message: "SOLL_SMTP_URL and SOLL_MAIL_VON go together: set both or neither",
  });

export type Env = {
  port: number;
  host: string;
  version: string;
  dataDir: string;
  /** The static build of the web app, or null when Vite serves it (development) */
  webDir: string | null;
  /** The decoded key; never logged */
  geheimerSchluessel: Uint8Array;
  /** Where the instance is reached, for links in invitations and for Better Auth */
  url: string;
  /** SMTP for mail, or null when the instance sends none */
  smtp: { url: string; von: string } | null;
  /** Clockodo's API for imports, or null for its real address (S-703) */
  clockodoApi: string | null;
  /** Personio's API for imports, or null for its real address (S-704) */
  personioApi: string | null;
  /** MOCO's API for imports, or null for its real address */
  mocoApi: string | null;
  /** One stand-in for the shift planners' APIs, or null for their real addresses (S-706) */
  schichtplanerApi: string | null;
  /** Stand-ins for Toggl Track and Clockify, or null for their real addresses (S-707) */
  togglApi: string | null;
  clockifyApi: string | null;
  /** Origins an import or the link to Haben may call although http or private (S-705, S-606) */
  importErlaubt: ReadonlySet<string>;
  /** Whether anyone may create an account, not only the first and the invited (SOLL_REGISTRIERUNG) */
  registrierungOffen: boolean;
  /** How many daily backups the server keeps, or null when it makes none (#218) */
  sicherungenBehalten: number | null;
  /** Trusted reverse proxies (IPs or CIDRs) for X-Forwarded-For; empty means header is ignored */
  trustedProxies: readonly string[];
};

/** Reads the settings or throws with the reason; the server refuses to start without a valid key */
export const parseEnv = (source: Record<string, string | undefined>): Env => {
  const parsed = envSchema.parse(source);
  return {
    port: parsed.SOLL_PORT,
    host: parsed.SOLL_HOST,
    version: parsed.SOLL_VERSION,
    dataDir: parsed.SOLL_DATA_DIR,
    webDir: parsed.SOLL_WEB_DIR ?? null,
    geheimerSchluessel: new Uint8Array(Buffer.from(parsed.SOLL_SECRET_KEY, "base64")),
    url: parsed.SOLL_URL,
    smtp:
      parsed.SOLL_SMTP_URL && parsed.SOLL_MAIL_VON
        ? { url: parsed.SOLL_SMTP_URL, von: parsed.SOLL_MAIL_VON }
        : null,
    clockodoApi: parsed.SOLL_CLOCKODO_API ?? null,
    personioApi: parsed.SOLL_PERSONIO_API ?? null,
    mocoApi: parsed.SOLL_MOCO_API ?? null,
    schichtplanerApi: parsed.SOLL_SCHICHTPLANER_API ?? null,
    togglApi: parsed.SOLL_TOGGL_API ?? null,
    clockifyApi: parsed.SOLL_CLOCKIFY_API ?? null,
    importErlaubt: erlaubteUrspruenge(parsed.SOLL_IMPORT_ALLOWED_ORIGINS),
    registrierungOffen: parsed.SOLL_REGISTRIERUNG === "offen",
    sicherungenBehalten: parsed.SOLL_BACKUP_KEEP ?? null,
    trustedProxies: proxysLesen(parsed.SOLL_TRUSTED_PROXIES),
  };
};

export type BetriebsEnv = { port: number; dataDir: string; url: string };

/** The settings of the commands next to the server, which work without the key */
export const parseBetriebsEnv = (source: Record<string, string | undefined>): BetriebsEnv => {
  const parsed = betriebsSchema.parse(source);
  return { port: parsed.SOLL_PORT, dataDir: parsed.SOLL_DATA_DIR, url: parsed.SOLL_URL };
};
