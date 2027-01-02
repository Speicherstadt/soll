import { MAX_BYTES } from "../modules/umzug/index.ts";

/** The largest body a route of /api/v1 takes: base64 of an import of 5 MiB with the JSON around it */
export const MAX_KOERPER = Math.ceil((MAX_BYTES * 4) / 3) + 64 * 1024;

/** The largest body without a sign-in: a password, a code, a passkey's answer */
export const MAX_KOERPER_OEFFENTLICH = 64 * 1024;

/**
 * The largest body the server takes at all, for Bun itself (its own default is 128 MiB). Above
 * `MAX_KOERPER`, so a body a little too large still gets the route's answer and not Bun's empty 413.
 */
export const MAX_KOERPER_SERVER = MAX_KOERPER + 1024 * 1024;

/** Reads a body up to `grenze` bytes, also for chunked streams without Content-Length. */
export const koerperLesen = async (
  anfrage: Request,
  grenze: number,
): Promise<Uint8Array<ArrayBuffer> | "zu_gross"> => {
  const angekuendigt = Number(anfrage.headers.get("content-length") ?? 0);
  if (angekuendigt > grenze) return "zu_gross";
  if (!anfrage.body) return new Uint8Array(0);
  const teile: Uint8Array[] = [];
  const leser = anfrage.body.getReader();
  // let: the running total over the chunks; summing them up again at each one would be quadratic
  let gesamt = 0;
  // let: the chunk at hand, until the stream says it is done
  for (let stueck = await leser.read(); !stueck.done; stueck = await leser.read()) {
    gesamt += stueck.value.byteLength;
    if (gesamt > grenze) {
      // not awaited: behind mitClientIp it settles only once the caller stops sending
      void leser.cancel().catch(() => {});
      return "zu_gross";
    }
    teile.push(stueck.value);
  }
  return Buffer.concat(teile, gesamt);
};
