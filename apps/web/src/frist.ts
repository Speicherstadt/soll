import type { Antwort } from "./api.ts";

/**
 * How long a call may take before it counts as no network: a server out of reach behind a working
 * Wi-Fi leaves `fetch` pending for minutes, and kiosk and queue must go on (S-803)
 */
export const FRIST_MS = 15_000;

/** The same where the device has something kept to show instead */
export const KURZE_FRIST_MS = 5_000;

/** The answer, or after `ms` the answer of no network (status 0); the timer ends with the call */
export const mitFrist = <T>(antwort: Promise<Antwort<T>>, ms = FRIST_MS): Promise<Antwort<T>> => {
  // let: set inside the promise, cleared when the race is over
  let uhr: ReturnType<typeof setTimeout> | undefined;
  const abgelaufen = new Promise<Antwort<T>>((fertig) => {
    uhr = setTimeout(() => fertig({ ok: false, status: 0, fehler: "netz" }), ms);
  });
  return Promise.race([antwort, abgelaufen]).finally(() => clearTimeout(uhr));
};
