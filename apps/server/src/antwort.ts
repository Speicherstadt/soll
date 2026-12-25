import type { Context, ErrorHandler, MiddlewareHandler } from "hono";
import { compress } from "hono/compress";
import { HTTPException } from "hono/http-exception";
import { type LogSink, redactUrl } from "./log.ts";

/** What every answer of the server carries, whatever the route */
const KOPFZEILEN = {
  "x-content-type-options": "nosniff",
  // no other page frames Soll and steers someone's taps (both, as old browsers know only the first)
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'",
  // the links of invitations and passwords carry their secret in the address
  "referrer-policy": "same-origin",
};

export const kopfzeilen: MiddlewareHandler = async (c, next) => {
  await next();
  // a route's own value is the stricter one (the calendar feed passes on nothing at all)
  for (const [name, wert] of Object.entries(KOPFZEILEN))
    if (!c.res.headers.has(name)) c.header(name, wert);
};

/** Packs text and JSON for whoever takes it: a year's evaluation of a business is over 10 MB */
export const komprimiert = (): MiddlewareHandler => compress();

/**
 * An error no route caught, as JSON like every refusal and without details. The log names the place;
 * of a failed query only the database's own words, as Drizzle's message lists the values
 */
export const fehlerAntwort =
  (log: LogSink): ErrorHandler =>
  (fehler, c: Context) => {
    if (fehler instanceof HTTPException) return fehler.getResponse();
    const grund = fehler.cause instanceof Error ? fehler.cause : fehler;
    log(
      JSON.stringify({
        fehler: `${grund.name}: ${grund.message}`,
        path: redactUrl(c.req.url),
        stelle: (fehler.stack ?? "").split("\n").filter((zeile) => /^\s+at /.test(zeile)),
      }),
    );
    return c.json({ fehler: "server_fehler" }, 500);
  };
