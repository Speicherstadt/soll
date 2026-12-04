import { type Context, Hono } from "hono";

/*
 * A stand-in for MOCO's API v1 (CLAUDE.md: a stand-in for each import API built from its
 * OpenAPI document, docs.mocoapp.com/api/docs/v1.yaml): the key as `Authorization: Token
 * token=…` (else 401), `/api/v1/users` (archived only with include_archived=true),
 * `/api/v1/users/presences` and `/api/v1/schedules` with `from`/`to` (schedules also
 * `absence_code`), pages with `X-Page`, `X-Per-Page`, `X-Total` and `Link: <…>; rel="next"`.
 * Answers through `fetch`, no network.
 */

export type MocoDaten = {
  users: (Record<string, unknown> & { active: boolean })[];
  presences: (Record<string, unknown> & { date: string })[];
  schedules: (Record<string, unknown> & { date: string; assignment: { code: string } })[];
};

const nutzer = (id: number, firstname: string, lastname: string, active = true) => ({
  id,
  firstname,
  lastname,
  active,
  extern: false,
  email: `${firstname.toLowerCase()}@weber-haustechnik.de`,
  iban: "DE89 3704 0044 0532 0130 00",
});
const wer = (id: number) => ({ id, firstname: "x", lastname: "y" });
const anwesenheit = (id: number, user: number, date: string, from: string, to: string | null) => ({
  id,
  date,
  from,
  to,
  is_home_office: false,
  user: wer(user),
  created_at: "2026-09-01T06:00:00Z",
  updated_at: "2026-09-01T06:00:00Z",
});
const CODES = { 2: "Feiertag", 3: "Krankheit", 4: "Urlaub" } as const;
const absenz = (id: number, user: number, date: string, code: 2 | 3 | 4, am = true, pm = true) => ({
  id,
  date,
  comment: code === 3 ? "Bandscheibe" : null,
  am,
  pm,
  symbol: null,
  assignment: {
    id: 780 + code,
    name: CODES[code],
    code: String(code),
    customer_name: null,
    color: "#BBB",
    type: "Absence",
  },
  user: wer(user),
});

/** Weber Haustechnik in MOCO: Sandra, Max, Leon (archived); September 2026 */
export const WEBER_IN_MOCO: MocoDaten = {
  users: [
    nutzer(933, "Sandra", "Kühn"),
    nutzer(934, "Max", "Brandt"),
    nutzer(935, "Leon", "Vogt", false),
  ],
  presences: [
    anwesenheit(5001, 933, "2026-09-01", "07:00", "12:00"),
    anwesenheit(5002, 933, "2026-09-01", "12:30", "15:30"),
    anwesenheit(5003, 934, "2026-09-01", "06:45", "14:45"),
    anwesenheit(5004, 933, "2026-09-02", "07:00", "15:00"),
    anwesenheit(5005, 934, "2026-09-02", "07:00", null),
    anwesenheit(5006, 933, "2026-10-01", "07:00", "15:00"),
  ],
  schedules: [
    absenz(7001, 933, "2026-09-14", 4),
    absenz(7002, 933, "2026-09-15", 4, true, false),
    absenz(7003, 934, "2026-09-21", 3),
    absenz(7004, 933, "2026-09-24", 2),
  ],
};

export type MocoStoerung = 401 | 403 | 429 | 500 | "weiter" | "kaputt" | "fremd";
export type MocoAnfrage = { pfad: string; abfrage: URLSearchParams; host: string };

export const mocoErsatz = (o: { schluessel: string; daten: MocoDaten; seitengroesse?: number }) => {
  const anfragen: MocoAnfrage[] = [];
  const stoerungen: MocoStoerung[] = [];
  const app = new Hono();
  const groesse = o.seitengroesse ?? 100;

  const seite = (c: Context, alle: readonly unknown[]) => {
    const url = new URL(c.req.url);
    const nr = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
    const kopf: Record<string, string> = {
      "X-Page": String(nr),
      "X-Per-Page": String(groesse),
      "X-Total": String(alle.length),
    };
    const stoerung = stoerungen.shift();
    if (stoerung === "fremd") kopf.Link = '<https://anderswo.test/api/v1/users?page=2>; rel="next"';
    else if (nr * groesse < alle.length) {
      url.searchParams.set("page", String(nr + 1));
      kopf.Link = `<${url.href}>; rel="next"`;
    }
    if (stoerung === "weiter") return c.redirect("https://anderswo.test/login", 302);
    if (stoerung === "kaputt") return c.text("<html>MOCO</html>", 200);
    if (stoerung === 429) return c.json({ message: "Too Many Requests" }, 429);
    if (typeof stoerung === "number") return c.json({ message: "Error" }, stoerung);
    return c.json(alle.slice((nr - 1) * groesse, nr * groesse), 200, kopf);
  };

  const zeitraum = (c: Context) => {
    const von = c.req.query("from");
    const bis = c.req.query("to");
    return (r: { date: string }) => (!von || r.date >= von) && (!bis || r.date <= bis);
  };

  app.use(async (c, next) => {
    const url = new URL(c.req.url);
    anfragen.push({ pfad: url.pathname, abfrage: url.searchParams, host: url.host });
    if (c.req.header("authorization") !== `Token token=${o.schluessel}`)
      return c.json({ message: "Unauthorized" }, 401);
    await next();
  });
  app.get("/api/v1/users", (c) =>
    seite(
      c,
      o.daten.users.filter((u) => u.active || c.req.query("include_archived") === "true"),
    ),
  );
  app.get("/api/v1/users/presences", (c) => seite(c, o.daten.presences.filter(zeitraum(c))));
  app.get("/api/v1/schedules", (c) => {
    const codes = c.req.query("absence_code")?.split(",");
    return seite(
      c,
      o.daten.schedules
        .filter(zeitraum(c))
        .filter((s) => !codes || codes.includes(s.assignment.code)),
    );
  });
  app.notFound((c) => c.json({ message: "Not Found" }, 404));
  return {
    fetch: (anfrage: Request) => app.fetch(anfrage),
    anfragen,
    stoeren: (...folge: MocoStoerung[]) => stoerungen.push(...folge),
  };
};
