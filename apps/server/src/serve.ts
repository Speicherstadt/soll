import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createApp } from "./app.ts";
import { abgelaufenesLoeschen } from "./auth/abgelaufen.ts";
import { createAuth } from "./auth/auth.ts";
import { clientIpErmittler, mitClientIp } from "./auth/client-ip.ts";
import { oeffneDatenbank } from "./db/oeffnen.ts";
import { parseEnv } from "./env.ts";
import { aussonderungsSchleife, originaldateienAufraeumen } from "./modules/arbeitszeit/index.ts";
import {
  erinnerungsSchleife,
  pushPerFetch,
  vapidKontakt,
  vapidLaden,
} from "./modules/erinnerungen/index.ts";
import { abgleichSchleife, habenHolen } from "./modules/haben/index.ts";
import { smtpMailer } from "./modules/mail/index.ts";
import { DATENBANK } from "./modules/sicherung/index.ts";
import { sicherungsSchleife } from "./modules/sicherung/taeglich.ts";
import {
  CLOCKODO_API,
  dateispeicher,
  MOCO_API,
  PERSONIO_API,
  SCHICHTPLANER_ADRESSEN,
  type SchichtplanerAdressen,
  sicherHolen,
  TOGGL_API,
} from "./modules/umzug/index.ts";
import { MAX_KOERPER_SERVER } from "./routes/koerper.ts";

const lesen = () => {
  try {
    return parseEnv(process.env);
  } catch (fehler) {
    // The reason names the variable, never its value (src/env.ts)
    const gruende = (fehler as { issues?: { message: string }[] }).issues?.map(
      (issue) => issue.message,
    );
    console.error(
      JSON.stringify({ msg: "refusing to start", gruende: gruende ?? [String(fehler)] }),
    );
    process.exit(1);
  }
};

/** The shift planners' addresses, or all of one stand-in, whose paths do not overlap */
const adressenVon = (ersatz: string | null): SchichtplanerAdressen =>
  ersatz === null
    ? SCHICHTPLANER_ADRESSEN
    : {
        papershift: `${ersatz}/public_api/v1`,
        planday: ersatz,
        plandayId: ersatz,
        crewmeister: ersatz,
      };

/** This program itself: the compiled binary, or Bun with src/main.ts from the sources */
const PROGRAMM = Bun.isStandaloneExecutable
  ? [process.execPath]
  : [process.execPath, join(import.meta.dir, "main.ts")];

/** Starts the server: settings, database with its migrations, VAPID keys, reminders, HTTP */
export const serverStarten = (optionen: { ratenGrenze?: boolean } = {}) => {
  const env = lesen();
  mkdirSync(env.dataDir, { recursive: true });
  // Opening applies the migrations embedded in the binary (src/db/migrationen.gen.ts)
  const { db, schreibDb } = oeffneDatenbank(join(env.dataDir, DATENBANK), Date.now());
  const auth = createAuth({
    db,
    schreibDb,
    geheimerSchluessel: env.geheimerSchluessel,
    url: env.url,
    jetzt: Date.now,
    ratenGrenze: optionen.ratenGrenze ?? true,
    registrierungOffen: env.registrierungOffen,
  });

  // The instance creates its VAPID key pair on the first start
  const vapid = vapidLaden(db, schreibDb, env.geheimerSchluessel, Date.now());
  const mail = env.smtp ? smtpMailer(env.smtp.url, env.smtp.von) : null;
  const kontakt = vapidKontakt(env.url, env.smtp?.von);

  // the original files of imports beside the database
  const dateien = dateispeicher({ verzeichnis: () => join(env.dataDir, "dateien") });
  // inside `dateien`, so a file moves within one disk; the storage lists only its own folders
  const papierkorb = dateispeicher({
    verzeichnis: () => join(env.dataDir, "dateien", "papierkorb"),
  });
  // a business's Haben: public https only, unless the operator allows an origin
  const habenFetch = habenHolen(env.importErlaubt);
  const app = createApp({
    log: (line) => console.log(line),
    now: Date.now,
    version: env.version,
    db,
    schreibDb,
    auth,
    url: env.url,
    mail,
    geheimerSchluessel: env.geheimerSchluessel,
    vapidOeffentlich: vapid.oeffentlich,
    webVerzeichnis: env.webDir,
    // messages about the plan go the same way as the reminders
    push: { vapid, kontakt, senden: pushPerFetch },
    dateien,
    habenFetch,
    // Clockodo's API for imports; another address only for a stand-in in the e2e tests
    clockodo: { fetch, basis: env.clockodoApi ?? CLOCKODO_API },
    // Kimai instances for imports: public https only, unless the operator allows an origin
    kimai: { holen: sicherHolen(), erlaubt: env.importErlaubt },
    // Personio's API for imports at its fixed address; another only for the e2e stand-in
    personio: { holen: sicherHolen(), basis: env.personioApi ?? PERSONIO_API },
    // MOCO's API at the account's subdomain of mocoapp.com, a request a second; the e2e stand-in
    // without the pause
    moco: env.mocoApi
      ? { holen: sicherHolen(), basis: env.mocoApi, pauseMs: 0 }
      : { holen: sicherHolen(), basis: MOCO_API },
    // Papershift, Planday and Crewmeister at their own addresses; a stand-in only in e2e
    schichtplaner: { holen: sicherHolen(), adressen: adressenVon(env.schichtplanerApi) },
    // Toggl Track and Clockify at their fixed addresses; stand-ins only in e2e
    toggl: { holen: sicherHolen(), basis: env.togglApi ?? TOGGL_API },
    clockify: { holen: sicherHolen(), basis: env.clockifyApi },
  });

  // Reminders every minute; the loop reads stamps and never writes one
  erinnerungsSchleife(
    {
      db,
      schreibDb,
      geheimerSchluessel: env.geheimerSchluessel,
      vapid,
      url: env.url,
      kontakt,
      push: pushPerFetch,
      mail,
    },
    Date.now,
    (zeile) => console.log(zeile),
  );

  // Removal after the retention period, at the start and every 6 hours, then of whatever
  // let someone in and has expired (#217)
  const log = (zeile: string) => console.log(zeile);
  aussonderungsSchleife(db, schreibDb, Date.now, log, undefined, {
    danach: () => {
      void abgelaufenesLoeschen(db, schreibDb, Date.now(), log);
      originaldateienAufraeumen(db, dateien, papierkorb, Date.now()).catch((fehler) =>
        log(JSON.stringify({ msg: "dateien aufräumen fehlgeschlagen", fehler: String(fehler) })),
      );
    },
  });

  // Customers from Haben, where the owner switched the sync on: at the start and every 6 hours
  abgleichSchleife(
    { db, schreibDb, schluessel: env.geheimerSchluessel, holen: habenFetch },
    Date.now,
    log,
  );

  // A checked backup a day, only when the operator asks for it (#218)
  if (env.sicherungenBehalten !== null)
    sicherungsSchleife(
      { datenVerzeichnis: env.dataDir, behalten: env.sicherungenBehalten, programm: PROGRAMM },
      Date.now,
      (zeile) => console.log(zeile),
    );

  const clientIp = clientIpErmittler(env.trustedProxies);
  const server = Bun.serve({
    port: env.port,
    hostname: env.host,
    // before any route, also for those that never read the body
    maxRequestBodySize: MAX_KOERPER_SERVER,
    fetch: (request, srv) =>
      app.fetch(mitClientIp(request, clientIp(request.headers, srv.requestIP(request)?.address))),
  });
  console.log(JSON.stringify({ msg: "listening", url: server.url.href }));
};
