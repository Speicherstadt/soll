import type { Stempelart } from "@soll/arbeitszeit";
import { useMutation, useQueryClient } from "@tanstack/solid-query";
import { createSignal, onSettled } from "solid-js";
import { api } from "../api.ts";
import { offlineSchlange } from "../offline/schlange.ts";
import { m } from "../paraglide/messages.js";
import { ruhe } from "../rahmen/ruhe.ts";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { betriebVeraltet, TAG_AENDERT, tagQuelle } from "./quelle.ts";

/** How long a tap waits for the server before the stamp shows as waiting and the buttons go on */
const GEDULD_MS = 3_000;

/**
 * Stamping on Heute: the running day from the server, the device's offline queue beside it,
 * and one function for a tap on a button. Soll never stamps by itself (CLAUDE.md).
 */
export const heuteStempeln = () => {
  const client = useQueryClient();
  // the person and business of the session, never of a day kept on the device: on a shared browser
  // that day may be the previous person's (a business kept from before the offline queue names no
  // person)
  const konto = () => {
    const betrieb = aktuellerBetrieb();
    return betrieb?.nutzerId ? { betriebId: betrieb.betriebId, nutzerId: betrieb.nutzerId } : null;
  };
  // the queue reads the day's distance to the server's clock only when asked
  let quelle: ReturnType<typeof tagQuelle> | undefined;
  const schlange = offlineSchlange(konto, () => quelle?.abstand() ?? 0);
  const tag = tagQuelle(() => ({}), schlange.offline);
  quelle = tag;
  const [fehler, setFehler] = createSignal("");
  // a double tap on Kommen would start a break at once; `ruhen` runs before the mutation ends, so no
  // tap slips in between, and only for a stamp that counts: one that failed can be tapped again
  const { ruht, ruhen } = ruhe();

  /** What a stamp changes: the day (here and on Zeiten) and its month */
  const neuLaden = async () => {
    betriebVeraltet(client);
    await Promise.all(TAG_AENDERT.map((queryKey) => client.invalidateQueries({ queryKey })));
  };
  // what waits from before (another visit, another tab) goes out once Heute shows
  onSettled(() => {
    void schlange.auffrischen().then(() => schlange.senden(neuLaden));
  });
  schlange.wiederholen(neuLaden);

  /**
   * A stamp goes into the device's queue first, numbered and signed, and out at once if the network
   * allows; without a network it waits and Heute counts on with it. Without the queue (no WebCrypto
   * or IndexedDB) a stamp goes live only, as before the offline queue. Resolves with the error to
   * show, if any.
   */
  const vorgang = useMutation(() => ({
    mutationFn: async (art: Stempelart): Promise<string> => {
      const eintrag = await schlange.aufnehmen(art);
      if (eintrag) {
        const abgelehnt = await Promise.race([
          schlange.senden(neuLaden, eintrag.nummer),
          new Promise<false>((fertig) => setTimeout(() => fertig(false), GEDULD_MS)),
        ]);
        await schlange.auffrischen();
        if (!abgelehnt) ruhen();
        return "";
      }
      const antwort = await api("/api/v1/arbeitszeit/stempelungen", {
        body: { art, geraetZeitpunkt: Date.now() },
      });
      if (!antwort.ok) return m.stempeln_fehler();
      await neuLaden();
      ruhen();
      return "";
    },
  }));

  const ohneNetz = () => tag.ohneNetz() || schlange.ohneNetz();
  /**
   * What stands above the buttons: whether the card of the queue shows and with which text, and the
   * one of the gaps. As it changes the buttons move under the finger, not with every reload.
   */
  const darueber = () =>
    [schlange.wartende().length > 0, ohneNetz(), (tag.ansicht()?.luecken.length ?? 0) > 0].join();

  /** The buttons rest until the new state shows (the old one would offer the same step) and a moment on */
  const arbeitet = () => vorgang.isPending || ruht();
  const stempeln = async (art: Stempelart) => {
    if (arbeitet()) return;
    setFehler(await vorgang.mutate(art));
  };

  return { quelle: tag, schlange, fehler, arbeitet, ruhen, stempeln, ohneNetz, darueber };
};
