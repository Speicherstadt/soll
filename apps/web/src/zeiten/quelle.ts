import type { Tagesstand } from "@soll/arbeitszeit";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/solid-query";
import { createMemo, createSignal, onSettled } from "solid-js";
import { alle, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { mitWartenden } from "../offline/heute.ts";
import { type Geladen, type Offline, tagHolen } from "./holen.ts";
import { standVon } from "./stand.ts";
import type { TagAnsicht } from "./typen.ts";

/** How often the running day counts on: the minutes change once a minute */
const TAKT_MS = 15_000;

/** What a change to stamps changes: every day shown and its month */
export const TAG_AENDERT = [alle(PFAD.tag), alle(PFAD.monat), alle(PFAD.stoppuhr)];

/** Loads "Heute im Betrieb" again without holding up the write that changed a stamp (#138) */
export const betriebVeraltet = (client: QueryClient): void => {
  const queryKey = ressourcen.betriebHeute().schluessel;
  // cancel first: a first load still running has no data, and invalidating alone would keep it
  void client.cancelQueries({ queryKey }).then(() => client.invalidateQueries({ queryKey }));
};

export type Anfrage = { datum?: string | undefined; nutzerId?: string | undefined };

/**
 * A working day from the server (GET /api/v1/arbeitszeit/tag, a query per day and person), counted
 * on with the same pure function the server uses (`tagesstand`), on the server's clock: the device's
 * clock may be wrong, so the app keeps only its distance to the server's. Read `ansicht` and `stand`
 * under `<Loading>`.
 */
export const tagQuelle = (anfrage: () => Anfrage, offline?: Offline) => {
  const [jetzt, setJetzt] = createSignal(Date.now());
  // the distance as last answered, for the queue's imperative reads (they must never wait)
  const [abstand, setAbstand] = createSignal(0);
  const client = useQueryClient();
  const ressource = () => ressourcen.tag(anfrage());
  const abfrage = useQuery(() => {
    const r = ressource();
    return {
      queryKey: r.schluessel,
      // stamped at the terminal or on another device while the app was out of sight
      refetchOnWindowFocus: true,
      queryFn: async ({ queryKey }) => {
        const uhrStellen = (neu: Geladen) => {
          setAbstand(neu.abstand);
          setJetzt(Date.now() + neu.abstand);
        };
        const vorher = client.getQueryData<Geladen>(queryKey);
        const neu = await tagHolen(r, offline, vorher, (spaet) => {
          // the day loaded again since is newer than this answer
          if (client.getQueryData<Geladen>(queryKey) !== neu) return false;
          // a stamp went out after this was asked: only the load after it knows it
          if (client.getQueryState(queryKey)?.isInvalidated) return false;
          client.setQueryData(queryKey, spaet);
          uhrStellen(spaet);
          return true;
        });
        // the late answer to an earlier load came while this one found no network: it stays
        const inzwischen = client.getQueryData<Geladen>(queryKey);
        if (neu.ohneNetz && inzwischen && inzwischen !== vorher) return inzwischen;
        uhrStellen(neu);
        return neu;
      },
    };
  });
  onSettled(() => {
    // a day shown without a network loads again by itself, whether or not a stamp waits
    const nachladen = () => {
      const { schluessel } = ressource();
      if (client.getQueryData<Geladen>(schluessel)?.ohneNetz)
        // not `invalidateQueries`: nothing changed, so a late answer still counts
        void client.refetchQueries(
          { queryKey: schluessel, type: "active" },
          { cancelRefetch: false },
        );
    };
    const takt = setInterval(() => {
      setJetzt(Date.now() + abstand());
      nachladen();
    }, TAKT_MS);
    globalThis.addEventListener("online", nachladen);
    return () => {
      clearInterval(takt);
      globalThis.removeEventListener("online", nachladen);
    };
  });
  /** the day with what still waits on this device (only on Heute), as the server would show it */
  const ansicht = createMemo((): TagAnsicht | null => {
    const tag = abfrage.data.ansicht;
    if (!tag) return null;
    return mitWartenden(tag, offline?.wartende() ?? [], Math.max(jetzt(), tag.jetzt));
  });
  const stand = createMemo((): Tagesstand | null => {
    const tag = ansicht();
    if (!tag) return null;
    return standVon(tag, jetzt());
  });
  return {
    ansicht,
    stand,
    fehler: () => abfrage.data.fehler,
    ohneNetz: () => abfrage.data.ohneNetz,
    abstand,
    /** what changes this day; the query loads it again */
    schluessel: () => ressource().schluessel,
  };
};
