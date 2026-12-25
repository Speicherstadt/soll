import type { Monat } from "@soll/arbeitszeit";
import { createSignal, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { Seite } from "../rahmen/seite.tsx";
import { hatRolle } from "../sitzung/rolle.ts";
import { ZeitenWechsler } from "../zeiten/ansichtWechsler.tsx";
import { Auswahl } from "./auswahl.tsx";
import { type Bericht, Ergebnis, Rueckfrage, Sammelabschluss } from "./sammelabschluss.tsx";
import type { PersonStand } from "./sammeln.ts";
import { monatText } from "./text.ts";
import { UebersichtTabelle } from "./uebersichtTabelle.tsx";

/** What the owner chose in a month: choosing in another month starts anew */
type Wahl = { monat: Monat; ids: ReadonlySet<string> };
type Frage = { monat: Monat; personen: PersonStand[] };

/** The list of a month as loaded, for the owner with what closes several at once */
const Liste = (props: { monat: Monat }) => {
  const liste = abfrage(() => ressourcen.monatsuebersicht(props.monat));
  const stand = () => daten(liste.data);
  const personen = () => stand()?.personen ?? [];
  const [wahl, setWahl] = createSignal<Wahl | null>(null);
  const [frage, setFrage] = createSignal<Frage | null>(null);
  const [bericht, setBericht] = createSignal<Bericht | null>(null);
  const gewaehlt = (): ReadonlySet<string> => {
    const w = wahl();
    return w?.monat === props.monat ? w.ids : new Set();
  };
  const waehle = (ids: string[]) => setWahl({ monat: props.monat, ids: new Set(ids) });
  const gemeldet = () => (bericht()?.monat === props.monat ? bericht() : null);
  const waehlbar = () =>
    hatRolle("inhaber") ? personen().filter((person) => person.gesammelt) : [];
  return (
    <>
      <Fehler text={liste.data.ok ? "" : m.laden_fehler()} />
      <Show when={gemeldet()}>{(b) => <Ergebnis bericht={b()} />}</Show>
      <Show when={frage()}>
        {(f) => (
          <Rueckfrage
            monat={f().monat}
            personen={f().personen}
            onAbbrechen={() => setFrage(null)}
            onFertig={(neu) => {
              setFrage(null);
              setWahl(null);
              setBericht(neu);
            }}
          />
        )}
      </Show>
      <Show when={stand()}>
        {(s) => (
          <p class="text-muted-foreground">
            {s().vorbei
              ? m.monat_alle_summe({
                  anzahl: personen().filter((p) => p.abgeschlossenAm !== null).length,
                  von: personen().length,
                })
              : m.monat_laeuft()}
          </p>
        )}
      </Show>
      <Show when={waehlbar().length > 0}>
        <Sammelabschluss
          waehlbar={waehlbar()}
          gewaehlt={gewaehlt()}
          onAlle={(an) => waehle(an ? waehlbar().map((person) => person.nutzerId) : [])}
          onAbschliessen={(auswahl) => {
            setBericht(null);
            setFrage({ monat: props.monat, personen: auswahl });
          }}
        />
      </Show>
      <Show
        when={personen().length > 0}
        fallback={
          <Show when={stand()}>
            <p class="text-muted-foreground">{m.monat_alle_niemand()}</p>
          </Show>
        }
      >
        <UebersichtTabelle
          monat={props.monat}
          vorbei={stand()?.vorbei ?? false}
          personen={personen()}
          waehlbar={waehlbar().length > 0}
          gewaehlt={gewaehlt()}
          onWaehlen={(id, an) =>
            waehle([...[...gewaehlt()].filter((alt) => alt !== id), ...(an ? [id] : [])])
          }
        />
      </Show>
    </>
  );
};

/** Where everyone's month stands, for owner and planner (#213) */
export const UebersichtSeite = (props: { monat: Monat; onMonat: (monat: Monat) => void }) => (
  <Seite titel={m.monat_alle_seite({ monat: monatText(props.monat) })}>
    <ZeitenWechsler aktiv="monat" />
    <Auswahl monat={props.monat} onMonat={props.onMonat} />
    <Loading on={props.monat} fallback={<p role="status">{m.monat_alle_laedt()}</p>}>
      <Liste monat={props.monat} />
    </Loading>
  </Seite>
);
