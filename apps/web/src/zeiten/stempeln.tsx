import type { Stempelart } from "@soll/arbeitszeit";
import { Button, Icon } from "@soll/ui";
import { LogIn, LogOut, Pause, Play, Plus } from "lucide";
import { createSignal, createUniqueId, Loading, Show } from "solid-js";
import { AbgelehntListe, LueckenKarte, WartendKarte } from "../offline/hinweise.tsx";
import { m } from "../paraglide/messages.js";
import { BeiWechsel } from "../rahmen/beiWechsel.tsx";
import { breit } from "../rahmen/breite.ts";
import { mitFokus } from "../rahmen/fokus.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { buchtProjektzeit } from "../stoppuhr/bucht.ts";
import { HeuteZeile } from "../stoppuhr/heuteZeile.tsx";
import { type Aktion, aktionenFuer } from "./aktionen.ts";
import { AusblickKarte, BefundListe } from "./befunde.tsx";
import { heuteStempeln } from "./heute.ts";
import { type Korrektur, KorrekturDialog } from "./korrektur.tsx";
import { LaufenderTag } from "./laufenderTag.tsx";
import { AenderungListe, StempelListe } from "./stempelListe.tsx";
import { tagText } from "./text.ts";

const NAMEN: Record<Aktion["name"], () => string> = {
  kommen: () => m.stempeln_kommen(),
  gehen: () => m.stempeln_gehen(),
  pause_starten: () => m.stempeln_pause_starten(),
  pause_beenden: () => m.stempeln_pause_beenden(),
};

const ICONS = { kommen: LogIn, gehen: LogOut, pause_starten: Pause, pause_beenden: Play };

/**
 * Heute with working time (design/mockup/Main.dc.html): the running day, the next finding, the big
 * button for the next step and Gehen beside it, the stamps of the day with their corrections; what
 * waits in the device's offline queue, what the server refused, and gaps in a device's numbers. For
 * an owner who does not stamp (`nurOffenes`, #141) it shows only while something is open: a shift to
 * end, or stamps of this device the server does not have yet, which go out from here.
 */
export const Stempeln = (props: { nurOffenes?: boolean }) => {
  const { quelle, schlange, fehler, arbeitet, ruhen, stempeln, ohneNetz, darueber } =
    heuteStempeln();
  const [korrektur, setKorrektur] = createSignal<Korrektur | null>(null);
  const aktionen = () => aktionenFuer(quelle.stand()?.zustand ?? "aus");
  const hauptId = createUniqueId();
  const sichtbar = () =>
    !props.nurOffenes ||
    aktionen().neben !== null ||
    schlange.wartende().length + schlange.abgelehnte().length > 0;
  // Gehen goes with its own tap: the next step gets the focus
  const tippen = (art: Stempelart) =>
    mitFokus(
      () => stempeln(art),
      () => document.getElementById(hauptId),
    );
  const amHandy = !breit();
  return (
    <Loading>
      <Show
        when={sichtbar() && quelle.ansicht()}
        fallback={<Fehler text={quelle.fehler() ? m.laden_fehler() : ""} />}
      >
        {(ansicht) => (
          <div class="flex h-full min-w-0 flex-col gap-5 rounded-xl border border-border bg-background p-6">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-semibold text-[16px] leading-6">{tagText(ansicht().tag)}</h2>
              <Button
                variant="outline"
                class="min-h-11 px-3 text-[13px] md:h-8 md:min-h-8"
                onClick={() =>
                  setKorrektur({
                    modus: "nachtragen",
                    tag: ansicht().tag,
                    nutzerId: ansicht().nutzerId,
                  })
                }
              >
                <Icon icon={Plus} size={14} />
                {m.nachtragen()}
              </Button>
            </div>
            <WartendKarte anzahl={schlange.wartende().length} ohneNetz={ohneNetz()} />
            <BeiWechsel wert={darueber()} onWechsel={ruhen} />
            <LueckenKarte luecken={ansicht().luecken} />
            <Show when={quelle.stand()}>
              {(stand) => (
                <>
                  <LaufenderTag
                    eingebettet
                    ohneSollHinweis={props.nurOffenes === true}
                    stand={stand()}
                    sollMinuten={ansicht().sollMinuten}
                    feiertag={ansicht().feiertag}
                    gutschriftMinuten={ansicht().gutschriftMinuten}
                    aktionen={
                      <>
                        <Button
                          id={hauptId}
                          class="h-14 w-full rounded-xl text-[18px] sm:h-11 sm:w-auto sm:min-w-[148px] sm:rounded-lg sm:px-5 sm:text-[15px]"
                          aria-pressed={
                            aktionen().haupt.name.startsWith("pause")
                              ? (String(stand().zustand === "pause") as "true" | "false")
                              : undefined
                          }
                          aria-disabled={arbeitet() ? "true" : undefined}
                          onClick={() => tippen(aktionen().haupt.art)}
                        >
                          <Icon icon={ICONS[aktionen().haupt.name]} size={18} />
                          {NAMEN[aktionen().haupt.name]()}
                        </Button>
                        <Show when={aktionen().neben}>
                          {(neben) => (
                            <Button
                              variant="outline"
                              class="h-12 w-full rounded-xl text-[15px] sm:h-11 sm:w-auto sm:rounded-lg sm:px-4"
                              aria-disabled={arbeitet() ? "true" : undefined}
                              onClick={() => tippen(neben().art)}
                            >
                              <Icon icon={ICONS[neben().name]} size={18} />
                              {NAMEN[neben().name]()}
                            </Button>
                          )}
                        </Show>
                      </>
                    }
                    darunter={
                      <Show when={amHandy}>
                        <HeuteZeile
                          zustand={stand().zustand}
                          ruht={arbeitet()}
                          onGewechselt={ruhen}
                        />
                      </Show>
                    }
                  />
                  <Show when={stand().ausblick}>
                    {(ausblick) => <AusblickKarte ausblick={ausblick()} />}
                  </Show>
                  <Show when={stand().befunde.length > 0 || stand().nichtHinterlegt}>
                    <BefundListe
                      befunde={stand().befunde}
                      nichtHinterlegt={stand().nichtHinterlegt}
                      laufend={stand().zustand !== "aus"}
                    />
                  </Show>
                </>
              )}
            </Show>
            <Fehler text={fehler()} />
            <AbgelehntListe
              eintraege={schlange.abgelehnte()}
              onEntfernen={(eintrag) =>
                void mitFokus(
                  () => schlange.entfernen(eintrag),
                  () => document.getElementById(hauptId),
                )
              }
            />
            <div class="border-border border-t pt-4">
              <StempelListe
                stempelungen={ansicht().stempelungen}
                darfKorrigieren
                eingeklappt={amHandy && buchtProjektzeit()}
                onAendern={(stempel) => setKorrektur({ modus: "aendern", stempel })}
                onEntfernen={(stempel) => setKorrektur({ modus: "entfernen", stempel })}
              />
            </div>
            <AenderungListe aenderungen={ansicht().aenderungen} />
            <Show when={korrektur()}>
              {(aktuell) => (
                <KorrekturDialog korrektur={aktuell()} onSchliessen={() => setKorrektur(null)} />
              )}
            </Show>
          </div>
        )}
      </Show>
    </Loading>
  );
};
