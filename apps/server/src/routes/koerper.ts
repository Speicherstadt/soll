import { MAX_BYTES } from "../modules/umzug/index.ts";

/** The largest body a route of /api/v1 takes: base64 of an import of 5 MiB with the JSON around it */
export const MAX_KOERPER = Math.ceil((MAX_BYTES * 4) / 3) + 64 * 1024;

/** Reads a body up to `grenze` bytes, also for chunked streams without Content-Length. */
export const koerperLesen = async (
  anfrage: Request,
  grenze: number,
): Promise<Uint8Array<ArrayBuffer> | "zu_gross"> => {
  const angekuendigt = Number(anfrage.headers.get("content-length") ?? 0);
  if (angekuendigt > grenze) return "zu_gross";
  if (!anfrage.body) return new Uint8Array(0);
  const teile: Uint8Array[] = [];
  // let: the running total over the chunks; summing them up again at each one would be quadratic
  let gesamt = 0;
  // leaving the loop early cancels the stream
  for await (const teil of anfrage.body) {
    gesamt += teil.byteLength;
    if (gesamt > grenze) return "zu_gross";
    teile.push(teil);
  }
  return Buffer.concat(teile, gesamt);
};
