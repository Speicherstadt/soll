import { anfrage, type Route, vonSoll } from "../api.ts";
import { FRIST_MS, KURZE_FRIST_MS, mitFrist } from "../frist.ts";
import type { GemerkterTag } from "../offline/ablage.ts";
import type { Stempel, TagAnsicht } from "./typen.ts";

/**
 * For one's own running day on Heute (S-305): the stamps still waiting in the device's queue, and
 * the day as last loaded, kept on the device, so Heute opens and counts on without a network
 */
export type Offline = {
  wartende: () => Stempel[];
  merken: (tag: GemerkterTag) => Promise<void>;
  gemerkt: () => Promise<GemerkterTag | undefined>;
};

/** A day as the query keeps it: the day (if any), its distance to the server's clock, what failed */
export type Geladen = {
  ansicht: TagAnsicht | null;
  abstand: number;
  fehler: string;
  ohneNetz: boolean;
};

/** The day as it arrives, with how far this device's clock is off from the server's */
const mitAbstand = (ansicht: TagAnsicht): GemerkterTag => ({
  ansicht,
  abstand: ansicht.jetzt - Date.now(),
});

/**
 * Asks the server for a day (the query function of `tagQuelle`). Without a network the day shown
 * stays (or, on Heute, the day kept on the device comes back); a refusal keeps the day shown and
 * names the error. With nothing shown yet and a day kept on the device the wait is short, so Heute
 * opens on a network that hangs; the answer that comes after all goes to `nachtragen`, which says
 * whether it is still the newest: only then it is kept on the device too.
 */
export const tagHolen = async (
  ziel: Route<TagAnsicht>,
  offline: Offline | undefined,
  vorher: Geladen | undefined,
  nachtragen: (spaet: Geladen) => boolean = () => false,
): Promise<Geladen> => {
  const merken = (tag: GemerkterTag) => void offline?.merken(tag).catch(() => undefined);
  const frage = anfrage(ziel);
  const mitErsatz = offline !== undefined && !vorher?.ansicht;
  const erste = await mitFrist(frage, mitErsatz ? KURZE_FRIST_MS : FRIST_MS);
  // the device is read only when the network fails: an answer that is here never waits for it
  const gemerkt =
    mitErsatz && !erste.ok && !vonSoll(erste)
      ? await offline.gemerkt().catch(() => undefined)
      : undefined;
  const antwort =
    mitErsatz && !erste.ok && !gemerkt ? await mitFrist(frage, FRIST_MS - KURZE_FRIST_MS) : erste;
  if (antwort.ok) {
    const tag = mitAbstand(antwort.daten);
    merken(tag);
    return { ...tag, fehler: "", ohneNetz: false };
  }
  // a proxy answering while the server starts again is no network either: the day kept shows
  const ohneNetz = !vonSoll(antwort);
  if (ohneNetz && vorher?.ansicht) return { ...vorher, fehler: "", ohneNetz };
  if (ohneNetz && gemerkt) {
    void frage.then((spaet) => {
      if (!spaet.ok) return;
      const tag = mitAbstand(spaet.daten);
      if (nachtragen({ ...tag, fehler: "", ohneNetz: false })) merken(tag);
    });
    return { ansicht: gemerkt.ansicht, abstand: gemerkt.abstand, fehler: "", ohneNetz };
  }
  return {
    ansicht: vorher?.ansicht ?? null,
    abstand: vorher?.abstand ?? 0,
    fehler: antwort.fehler,
    ohneNetz,
  };
};
