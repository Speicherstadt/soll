import { AsyncLocalStorage } from "node:async_hooks";
import { passkey } from "@better-auth/passkey";
import { withBaseline } from "@speicherstadt/auth-baseline";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { organization, username } from "better-auth/plugins";
import { defaultAc } from "better-auth/plugins/organization/access";
import * as authSchema from "../db/auth-schema.ts";
import type { Db, SchreibDb } from "../db/oeffnen.ts";
import { betriebAnlegen } from "../modules/betrieb/index.ts";
import { aktivesMitglied, mitgliedschaftSpiegeln } from "../modules/mitglieder/index.ts";
import { ausgeschieden } from "./betriebe.ts";
import { CLIENT_IP_HEADER } from "./client-ip.ts";
import { type MitgliederDienst, mitgliederDienst } from "./mitglieder.ts";
import {
  PASSKEY_NEU,
  PASSKEY_REGELN,
  PASSKEY_ROUTEN_AUS,
  type PasskeyDienst,
  passkeyDienst,
  passkeyName,
  passkeyVermerken,
} from "./passkeys.ts";
import { type PasswortDienst, passwortDienst } from "./passwort.ts";
import { darf, ROLLEN } from "./rollen.ts";
import { type AuthAnfrage, anfragen, mitGemerktemHash, ueberholt } from "./ueberholt.ts";

export type AuthDeps = {
  db: Db;
  schreibDb: SchreibDb;
  /** SOLL_SECRET_KEY, decoded; Better Auth signs its cookies with it */
  geheimerSchluessel: Uint8Array;
  url: string;
  jetzt: () => number;
  /**
   * How passwords are hashed and checked; Better Auth's scrypt when left out. Only the test server
   * passes a fast stand-in: scrypt for every account made in a test kept the suite near its timeouts.
   */
  kennwort?: {
    hash: (kennwort: string) => Promise<string>;
    verify: (daten: { hash: string; password: string }) => Promise<boolean>;
  };
  /** Better Auth rate limiting; always on in production, only test harnesses may turn it off */
  ratenGrenze?: boolean;
  /** False: only the first account of an instance and invited people get one (SOLL_REGISTRIERUNG) */
  registrierungOffen?: boolean;
};

/**
 * What a role may do through Better Auth's own routes: nothing. Soll invites by link, changes roles
 * and lets people leave itself (mitglieder.ts), and the business row follows the organization only
 * through Soll's routes.
 */
const KEINE_RECHTE = {
  organization: [],
  member: [],
  invitation: [],
  team: [],
  ac: ["read"],
} as const;

/**
 * Better Auth's routes that stay off. For passwords: the first would write no link of the audit
 * chain and leave the other sessions open, the second lets an open session guess faster
 * (passwort.ts). For members and invitations: they know neither the last owner nor a last day
 * (mitglieder.ts), and `leave` asks for no right at all. For passkeys: see passkeys.ts.
 */
const AUS = [
  "/change-password",
  "/verify-password",
  "/organization/update-member-role",
  "/organization/remove-member",
  "/organization/leave",
  "/organization/invite-member",
  "/organization/cancel-invitation",
  "/organization/accept-invitation",
  "/organization/reject-invitation",
  // tells anyone which usernames exist; an invitation says so when it is accepted
  "/is-username-available",
  ...PASSKEY_ROUTEN_AUS,
];

/**
 * Better Auth's routes that show other members (names, e-mail addresses, roles): it asks only for
 * membership, Soll for the right to read the business, which a device lacks (rollen.ts)
 */
const MITGLIEDER_LESEN: readonly string[] = [
  "/organization/get-full-organization",
  "/organization/list-members",
  "/organization/get-active-member-role",
];

/** The actor of a change through Better Auth when no signed-in person made it */
const AKTEUR = "anmeldung";

/**
 * The person on whose request Better Auth runs its hooks: the hooks get no session, but the audit
 * chain names who changed a membership or role (CLAUDE.md, actor of each link)
 */
const akteure = new AsyncLocalStorage<string>();

/** Set while Soll itself creates the account of an accepted invitation */
const eingeladen = new AsyncLocalStorage<true>();

/** Whether a new account needs no invitation: always the first one, else nobody could set up */
const registrierbar = (db: Db, offen: boolean): boolean =>
  offen || db.select({ id: authSchema.user.id }).from(authSchema.user).limit(1).all().length === 0;

const registrierungZu = () =>
  new APIError("FORBIDDEN", {
    code: "REGISTRIERUNG_ZU",
    message: "new accounts need an invitation",
  });

/**
 * Right before an account is written: hashing the password takes a while, so several sign-ups on an
 * empty instance all get past the first check. Check and mark run in one go, without an await; the
 * mark goes when its request ends, or a sign-up whose write fails would keep the owner out.
 */
const nurEinErstesKonto = (db: Db, offen: boolean, vorgemerkt: Set<AuthAnfrage>) => ({
  user: {
    create: {
      before: async () => {
        if (offen || eingeladen.getStore()) return;
        if (vorgemerkt.size > 0 || !registrierbar(db, offen)) throw registrierungZu();
        const anfrage = anfragen.getStore();
        if (anfrage) vorgemerkt.add(anfrage);
      },
    },
  },
});

/**
 * Whoever left every business they were in signs in no more, by password or passkey (#180); told
 * only after the right password, and with their own reason, so they do not search for a typo
 */
const keineSitzungNachAustritt = (db: Db, jetzt: () => number) => ({
  session: {
    create: {
      before: async ({ userId }: { userId: string }) => {
        if (ausgeschieden(db, userId, jetzt()))
          throw new APIError("FORBIDDEN", {
            code: "AUSGESCHIEDEN",
            message: "this person has left the business",
          });
      },
    },
  },
});

type KontextFn = (betriebId: string) => { betriebId: string; akteur: string; jetzt: number };

const authHooks = (db: Db, schreibDb: SchreibDb, jetzt: () => number, offen: boolean) => ({
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/sign-up/email" && !eingeladen.getStore() && !registrierbar(db, offen))
      throw registrierungZu();
    // the username plugin says whether a name is taken; only an invitation sets one
    if (
      ctx.path === "/sign-up/email" &&
      !eingeladen.getStore() &&
      (ctx.body?.username !== undefined || ctx.body?.displayUsername !== undefined)
    )
      throw new APIError("BAD_REQUEST", { message: "a username comes with an invitation" });
    if (ctx.path === PASSKEY_NEU && !passkeyName.safeParse(ctx.body?.name).success)
      throw new APIError("BAD_REQUEST", { message: "a passkey needs a name" });
    if (!MITGLIEDER_LESEN.includes(ctx.path)) return;
    const sitzung = await getSessionFromCtx(ctx);
    if (!sitzung) return;
    // the business as Better Auth picks it: slug, then id, then the active one (each if not empty)
    const { organizationSlug, organizationId, userId } = (ctx.query ?? {}) as Record<
      string,
      string
    >;
    // one's own role is no one else's data
    if (ctx.path === "/organization/get-active-member-role" && !userId) return;
    const betriebId = organizationSlug
      ? (
          await ctx.context.adapter.findOne<{ id: string }>({
            model: "organization",
            where: [{ field: "slug", value: organizationSlug }],
          })
        )?.id
      : organizationId ||
        (sitzung.session as { activeOrganizationId?: string | null }).activeOrganizationId;
    const mitglied = betriebId && aktivesMitglied(db, betriebId, sitzung.user.id, jetzt());
    if (mitglied && !darf(mitglied.rolle, "mitglieder:lesen"))
      throw new APIError("FORBIDDEN", { message: "not allowed to read the members" });
  }),
  after: createAuthMiddleware(async (ctx) => {
    const { newSession, returned, internalAdapter, adapter } = ctx.context;
    const erfolg = returned !== undefined && !(returned instanceof Error);
    // read from the writable connection, which sees every write as soon as it is made
    const stand = { path: ctx.path, body: ctx.body, nutzerId: newSession?.user.id };
    if (erfolg && ueberholt(schreibDb.verbindung, stand)) {
      if (newSession) await internalAdapter.deleteSession(newSession.session.token);
      if (ctx.path === PASSKEY_NEU)
        await adapter.delete({
          model: "passkey",
          where: [{ field: "id", value: (returned as { id: string }).id }],
        });
      throw new APIError("UNAUTHORIZED", { message: "the password changed in the meantime" });
    }
    if (erfolg && ctx.path === PASSKEY_NEU)
      passkeyVermerken(schreibDb, returned as never, jetzt(), newSession?.session.id);
  }),
});

const organisationPlugin = (db: Db, schreibDb: SchreibDb, kontext: KontextFn) =>
  organization({
    creatorRole: "inhaber",
    // Better Auth's access types are invariant in the statements; the roles are built from them
    ac: defaultAc as never,
    roles: Object.fromEntries(
      ROLLEN.map((rolle) => [rolle, defaultAc.newRole(KEINE_RECHTE as never)]),
    ) as never,
    organizationHooks: {
      afterCreateOrganization: async ({ organization: org, member }) => {
        betriebAnlegen(schreibDb, kontext(org.id), org.name);
        mitgliedschaftSpiegeln(db, schreibDb, kontext(org.id), member.userId, member.role);
      },
    },
  });

/**
 * Better Auth with one organization per business, passkeys and usernames for people without e-mail
 * (BAULISTE.md S-106). Its tables stay outside the audit chain; its hooks mirror every business,
 * membership and role into Soll's tables, so these changes stand in the chain (CLAUDE.md).
 */
const betterAuthFuer = (
  {
    db,
    schreibDb,
    geheimerSchluessel,
    url,
    jetzt,
    kennwort = { hash: hashPassword, verify: verifyPassword },
    ratenGrenze = true,
    registrierungOffen = true,
  }: AuthDeps,
  vorgemerkt: Set<AuthAnfrage>,
) => {
  const kontext: KontextFn = (betriebId) => ({
    betriebId,
    akteur: akteure.getStore() ?? AKTEUR,
    jetzt: jetzt(),
  });
  return betterAuth({
    ...withBaseline(
      {
        baseURL: url,
        secret: Buffer.from(geheimerSchluessel).toString("base64"),
        // Better Auth owns its tables and writes them itself, on the writable connection
        database: drizzleAdapter(schreibDb.verbindung, {
          provider: "sqlite",
          schema: authSchema,
          transaction: false,
        }),
        // Password bounds (12–128) come from @speicherstadt/auth-baseline, matching routes/einladungen.ts
        emailAndPassword: {
          enabled: true,
          password: { hash: kennwort.hash, verify: mitGemerktemHash(kennwort.verify) },
        },
        disabledPaths: AUS,
        telemetry: { enabled: false },
        hooks: authHooks(db, schreibDb, jetzt, registrierungOffen),
        databaseHooks: {
          ...nurEinErstesKonto(db, registrierungOffen, vorgemerkt),
          ...keineSitzungNachAustritt(db, jetzt),
        },
      },
      { clientIpHeader: CLIENT_IP_HEADER, rateLimit: ratenGrenze },
    ),
    plugins: [
      username(),
      passkey({ rpID: new URL(url).hostname, rpName: "Soll", origin: url, ...PASSKEY_REGELN }),
      organisationPlugin(db, schreibDb, kontext),
    ],
  });
};

/** What Soll needs of Better Auth; the rest of the server sees only this */
export type Auth = {
  /** Better Auth's own routes under /api/auth */
  handler: (request: Request) => Promise<Response>;
  /** The signed-in user, their session and the business chosen in it, or null */
  sitzung: (
    headers: Headers,
  ) => Promise<{ nutzerId: string; sitzungId: string; betriebId: string | null } | null>;
  /** Changing a password and resetting it by link (#208) */
  passwort: PasswortDienst;
  /** Role changes, leaving and accepting an invitation (#180) */
  mitglieder: Omit<MitgliederDienst, "vollziehen">;
  /** One's own passkeys (#211) */
  passkeys: PasskeyDienst;
  /** Whether someone without an invitation may create an account now */
  registrierbar: () => boolean;
  /** An account with username and password, for a person without e-mail (invitation by link) */
  kontoAnlegen: (angaben: {
    benutzername: string;
    passwort: string;
    name: string;
    einladungId: string;
  }) => Promise<
    { ok: true; nutzerId: string } | { ok: false; grund: "benutzername_vergeben" | "ungueltig" }
  >;
};

export const createAuth = (deps: AuthDeps): Auth => {
  const vorgemerkt = new Set<AuthAnfrage>();
  const auth = betterAuthFuer(deps, vorgemerkt);
  const mitglieder = mitgliederDienst(deps.db, deps.schreibDb, deps.jetzt);
  const beantworten = async (request: Request, sitzungId: string | null) => {
    const anfrage: AuthAnfrage = { sitzungId };
    try {
      return await anfragen.run(anfrage, () => auth.handler(request));
    } finally {
      vorgemerkt.delete(anfrage);
    }
  };
  return {
    handler: async (request) => {
      mitglieder.vollziehen();
      // without refreshing, so the session cookie is renewed only by the request itself
      const angemeldet = await auth.api.getSession({
        headers: request.headers,
        query: { disableRefresh: true },
      });
      return angemeldet
        ? akteure.run(angemeldet.user.id, () => beantworten(request, angemeldet.session.id))
        : beantworten(request, null);
    },
    sitzung: async (headers) => {
      mitglieder.vollziehen();
      const ergebnis = await auth.api.getSession({ headers });
      if (!ergebnis) return null;
      const aktiv = (ergebnis.session as { activeOrganizationId?: string | null })
        .activeOrganizationId;
      return {
        nutzerId: ergebnis.user.id,
        sitzungId: ergebnis.session.id,
        betriebId: aktiv ?? null,
      };
    },
    registrierbar: () => registrierbar(deps.db, deps.registrierungOffen ?? true),
    mitglieder,
    passwort: passwortDienst(
      deps.db,
      deps.schreibDb,
      deps.jetzt,
      async () => (await auth.$context).password,
    ),
    passkeys: passkeyDienst(deps.db, deps.schreibDb, deps.jetzt, async (headers, name) => {
      const begonnen = await auth.api.generatePasskeyRegistrationOptions({
        headers,
        query: { name },
        returnHeaders: true,
      });
      return { optionen: begonnen.response, headers: begonnen.headers };
    }),
    kontoAnlegen: async ({ benutzername, passwort, name, einladungId }) => {
      try {
        const ergebnis = await eingeladen.run(true, () =>
          auth.api.signUpEmail({
            // Better Auth needs an address; a person invited without one gets an address that never
            // receives mail (.invalid, RFC 2606) and signs in with the username
            body: {
              email: `${einladungId}@einladung.soll.invalid`,
              password: passwort,
              name,
              username: benutzername,
            },
          }),
        );
        return { ok: true, nutzerId: ergebnis.user.id };
      } catch (fehler) {
        const text = String((fehler as { body?: { code?: string } }).body?.code ?? fehler);
        return {
          ok: false,
          grund: /USERNAME|ALREADY|EXIST/i.test(text) ? "benutzername_vergeben" : "ungueltig",
        };
      }
    },
  };
};
