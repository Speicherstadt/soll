import { Hono } from "hono";
import { fehlerAntwort, komprimiert, kopfzeilen } from "./antwort.ts";
import type { Auth } from "./auth/auth.ts";
import type { Db, SchreibDb } from "./db/oeffnen.ts";
import { formatRequestLog, type LogSink, redactUrl } from "./log.ts";
import type { Schichtquelle } from "./modules/arbeitszeit/index.ts";
import { schichtquelle } from "./modules/dienstplan/index.ts";
import type { Push } from "./modules/erinnerungen/index.ts";
import { habenHolen } from "./modules/haben/index.ts";
import type { Mailer } from "./modules/mail/index.ts";
import { terminalSchluesselAus } from "./modules/terminal/index.ts";
import {
  CLOCKODO_API,
  type ClockifyDeps,
  type ClockodoDeps,
  type Dateispeicher,
  type KimaiDeps,
  MOCO_API,
  type MocoDeps,
  PERSONIO_API,
  type PersonioDeps,
  SCHICHTPLANER_ADRESSEN,
  type SchichtplanerDeps,
  sicherHolen,
  TOGGL_API,
  type TogglDeps,
} from "./modules/umzug/index.ts";
import { ratenGrenze } from "./modules/zugaenge/index.ts";
import { abwesenheitRouten } from "./routes/abwesenheiten.ts";
import { anmeldungRouten } from "./routes/anmeldung.ts";
import { auskunftRouten } from "./routes/auskunft.ts";
import { auslastungRouten } from "./routes/auslastung.ts";
import { auswertungRouten } from "./routes/auswertung.ts";
import { betriebRouten } from "./routes/betrieb.ts";
import { buchungRouten } from "./routes/buchungen.ts";
import { datevRouten } from "./routes/datev.ts";
import { dienstplanRouten } from "./routes/dienstplan.ts";
import { feedRouten } from "./routes/dienstplan-kalender.ts";
import { einladungRouten, oeffentlicheEinladungRouten } from "./routes/einladungen.ts";
import { einrichtungRouten } from "./routes/einrichtung.ts";
import { erinnerungRouten } from "./routes/erinnerungen.ts";
import { habenRouten } from "./routes/haben.ts";
import { importRouten } from "./routes/importe.ts";
import { kartenRouten } from "./routes/karten.ts";
import { kioskRouten } from "./routes/kiosk.ts";
import { MAX_KOERPER_OEFFENTLICH } from "./routes/koerper.ts";
import { kontenRouten } from "./routes/konten.ts";
import { type Anfrage, angemeldet, koerperBis } from "./routes/kontext.ts";
import { kundenRouten } from "./routes/kunden.ts";
import { mcpRouten } from "./routes/mcp.ts";
import { mitgliederRouten } from "./routes/mitglieder.ts";
import { modellRouten } from "./routes/modelle.ts";
import { modulRouten } from "./routes/module.ts";
import { monatRouten } from "./routes/monat.ts";
import { openapiRouten } from "./routes/openapi.ts";
import { passkeyRouten } from "./routes/passkeys.ts";
import {
  kontoRouten,
  passwortLinkRouten,
  passwortVergessenRouten,
  passwortVersuche,
} from "./routes/passwort.ts";
import { personenRouten } from "./routes/personen.ts";
import { pinRouten } from "./routes/pins.ts";
import { projektRouten } from "./routes/projekte.ts";
import { pruefRouten } from "./routes/pruefen.ts";
import { pruefexportRouten } from "./routes/pruefexport.ts";
import { satzRouten } from "./routes/saetze.ts";
import { sollquellenRouten } from "./routes/sollquellen.ts";
import { standortRouten } from "./routes/standorte.ts";
import { stoppuhrRouten } from "./routes/stoppuhr.ts";
import { stundennachweisRouten } from "./routes/stundennachweise.ts";
import { taetigkeitRouten } from "./routes/taetigkeiten.ts";
import { terminalRouten } from "./routes/terminals.ts";
import { verfahrensdokuRouten } from "./routes/verfahrensdoku.ts";
import { zeitRouten } from "./routes/zeiten.ts";
import { zugangRouten } from "./routes/zugaenge.ts";
import { webAuslieferung } from "./web.ts";

/** The routes that read a body without a sign-in; a new one belongs here */
const OHNE_ANMELDUNG = [
  "/api/auth/*",
  "/api/v1/einladung/*",
  "/api/v1/passwort/*",
  "/api/v1/passwort-vergessen",
  "/api/v1/pruefen",
  "/api/v1/kiosk/koppeln",
];

export type AppDeps = {
  /** Where log lines go; stdout in production, a list in tests */
  log: LogSink;
  /** The clock, passed in so tests can fix it */
  now: () => number;
  version: string;
  db: Db;
  schreibDb: SchreibDb;
  auth: Auth;
  /** Where the instance is reached, for links in invitations and on time sheets */
  url: string;
  /** Mail over SMTP from the configuration; null while none is set */
  mail: Mailer | null;
  /** The planned shifts for absences; the plan itself unless a test passes one */
  schichten?: Schichtquelle;
  /**
   * The key of the encrypted columns (SOLL_SECRET_KEY; the key of the PIN lookup is derived from
   * it) and the public VAPID key
   */
  geheimerSchluessel: Uint8Array;
  vapidOeffentlich: string;
  /** The static build of apps/web (SOLL_WEB_DIR); absent, the server serves the API only */
  webVerzeichnis?: string | null;
  /** How the server calls a business's Haben, by default public https addresses only; a stand-in in tests */
  habenFetch?: typeof fetch;
  /** Web Push for messages about the plan; without it they go by mail only */
  push?: Push | null;
  /** The content-addressed store of the original files of imports */
  dateien: Dateispeicher;
  /** How the server calls Clockodo's API for an import; a stand-in in tests */
  clockodo?: ClockodoDeps;
  /** How the server calls a Kimai instance for an import; a stand-in in tests */
  kimai?: KimaiDeps;
  /** How the server calls Personio's API for an import; a stand-in in tests */
  personio?: PersonioDeps;
  /** How the server calls MOCO's API for an import; a stand-in in tests */
  moco?: MocoDeps;
  /** How the server calls Papershift, Planday and Crewmeister for an import */
  schichtplaner?: SchichtplanerDeps;
  /** How the server calls Toggl Track and Clockify for an import */
  toggl?: TogglDeps;
  clockify?: ClockifyDeps;
};

const modulGruppen = ({
  db,
  schreibDb,
  now,
  url,
  mail,
  schichten,
  geheimerSchluessel,
  vapidOeffentlich,
  habenFetch = habenHolen(new Set()),
  push = null,
}: Pick<
  AppDeps,
  | "db"
  | "schreibDb"
  | "now"
  | "url"
  | "mail"
  | "schichten"
  | "geheimerSchluessel"
  | "vapidOeffentlich"
  | "habenFetch"
  | "push"
>) => {
  const terminalSchluessel = terminalSchluesselAus(geheimerSchluessel);
  return modulRouten(db, {
    arbeitszeit: {
      "/modelle": modellRouten(db, schreibDb, now),
      "/sollquellen": sollquellenRouten(db, schreibDb, now),
      "/datev": datevRouten(db, schreibDb, now),
      "/monat": monatRouten(db, schreibDb, now, { url, mail }),
      "/abwesenheiten": abwesenheitRouten(db, schreibDb, now, {
        mail,
        schichten: schichten ?? schichtquelle(db),
      }),
      "/konten": kontenRouten(db, schreibDb, now),
      "/pruefexport": pruefexportRouten(db, now, { url }),
      "/erinnerungen": erinnerungRouten(db, schreibDb, now, {
        geheimerSchluessel,
        vapidOeffentlich,
        mailKonfiguriert: mail !== null,
      }),
      "/": zeitRouten(db, schreibDb, now),
    },
    projektzeit: {
      "/kunden": kundenRouten(db, schreibDb, now),
      "/projekte": projektRouten(db, schreibDb, now),
      "/taetigkeiten": taetigkeitRouten(db, schreibDb, now),
      "/saetze": satzRouten(db, schreibDb, now),
      "/stoppuhr": stoppuhrRouten(db, schreibDb, now),
      "/buchungen": buchungRouten(db, schreibDb, now),
      "/stundennachweise": stundennachweisRouten(db, schreibDb, now),
      "/auslastung": auslastungRouten(db, schreibDb, now),
      "/auswertung": auswertungRouten(db),
      "/haben": habenRouten(db, schreibDb, now, {
        schluessel: geheimerSchluessel,
        holen: habenFetch,
      }),
    },
    dienstplan: {
      "/": dienstplanRouten(db, schreibDb, now, {
        zustellung: { db, schreibDb, geheimerSchluessel, url, push, mail },
        url,
      }),
    },
    terminal: {
      "/pins": pinRouten(db, schreibDb, now, terminalSchluessel.pin),
      "/karten": kartenRouten(db, schreibDb, now, terminalSchluessel),
      "/": terminalRouten(db, schreibDb, now),
    },
  });
};

/** The routes without a sign-in; one that reads a body also goes into `OHNE_ANMELDUNG` */
const oeffentlicheRouten = (app: Hono, { db, auth, now, url, mail, log, version }: AppDeps) => {
  for (const pfad of OHNE_ANMELDUNG) app.use(pfad, koerperBis(MAX_KOERPER_OEFFENTLICH));
  app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  app.route("/api/v1/anmeldung", anmeldungRouten(auth, mail !== null));
  app.route("/api/v1/einladung", oeffentlicheEinladungRouten(db, auth, now));
  app.route("/api/v1/passwort", passwortLinkRouten(auth, now));
  app.route("/api/v1/passwort-vergessen", passwortVergessenRouten(auth, now, { url, mail, log }));
  app.route("/api/v1/pruefen", pruefRouten(db, now));
  app.route("/api/v1/openapi.json", openapiRouten({ version, url }));
};

/** The HTTP app: routes stay thin and call into src/modules (CLAUDE.md) */
export const createApp = (deps: AppDeps) => {
  const {
    log,
    now,
    version,
    db,
    schreibDb,
    auth,
    url,
    geheimerSchluessel,
    webVerzeichnis = null,
    dateien,
    clockodo = { fetch, basis: CLOCKODO_API },
    kimai = { holen: sicherHolen(), erlaubt: new Set() },
    personio = { holen: sicherHolen(), basis: PERSONIO_API },
    moco = { holen: sicherHolen(), basis: MOCO_API },
    schichtplaner = { holen: sicherHolen(), adressen: SCHICHTPLANER_ADRESSEN },
    toggl = { holen: sicherHolen(), basis: TOGGL_API },
    clockify = { holen: sicherHolen(), basis: null },
  } = deps;
  const terminalSchluessel = terminalSchluesselAus(geheimerSchluessel);
  const app = new Hono();

  app.use(async (c, next) => {
    const start = now();
    await next();
    log(
      formatRequestLog({
        time: new Date(start).toISOString(),
        method: c.req.method,
        path: redactUrl(c.req.url),
        status: c.res.status,
        ms: now() - start,
      }),
    );
  });

  app.use(kopfzeilen, komprimiert());
  app.onError(fehlerAntwort(log));

  app.get("/health", (c) => c.json({ status: "ok", version }));
  oeffentlicheRouten(app, deps);

  // one limit per token for the REST API and the MCP server together
  const zugang = { schreibDb, jetzt: now, grenze: ratenGrenze() };
  app.route(
    "/mcp",
    mcpRouten({ db, zugang, version, url, fetch: (anfrage, env) => app.fetch(anfrage, env) }),
  );
  // the calendar feed with its secret token, for a calendar app without a session
  app.route("/api/v1/ics", feedRouten(db, now));
  // the tablet with its device token, not a session
  app.route("/api/v1/kiosk", kioskRouten(db, schreibDb, now, terminalSchluessel));

  // one count of tries for everything that asks for the current password (#208, #211)
  const versuche = passwortVersuche(auth, now);
  const v1 = new Hono<Anfrage>()
    .use(angemeldet(auth, db, zugang, url))
    .route("/betrieb", betriebRouten(db, schreibDb, now))
    .route("/auskunft", auskunftRouten(db, now))
    .route("/einrichtung", einrichtungRouten(db, schreibDb, now))
    .route("/standorte", standortRouten(db, schreibDb, now))
    .route("/einladungen", einladungRouten(db, schreibDb, url, now))
    .route("/mitglieder", mitgliederRouten(db, auth, url, now))
    .route("/konto", kontoRouten(auth, versuche))
    .route("/konto/passkeys", passkeyRouten(auth, versuche))
    .route("/personen", personenRouten(db, schreibDb, now))
    .route("/zugaenge", zugangRouten(db, schreibDb, now))
    .route("/verfahrensdoku", verfahrensdokuRouten(db, schreibDb, now, version))
    .route(
      "/importe",
      importRouten(db, schreibDb, now, dateien, {
        clockodo,
        kimai,
        personio,
        moco,
        schichtplaner,
        toggl,
        clockify,
      }),
    )
    .route("/", modulGruppen(deps));
  app.route("/api/v1", v1);
  // Last, so every route of the API wins; unknown API paths stay 404 (src/web.ts)
  if (webVerzeichnis) app.get("*", webAuslieferung(webVerzeichnis));

  return app;
};
