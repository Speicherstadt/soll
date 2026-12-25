import { tagInBerlin } from "@soll/arbeitszeit";
import { Link } from "@tanstack/solid-router";
import { createUniqueId, For, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { type Daten, ressourcen } from "../abfragen/schluessel.ts";
import { kurzerTag, monatText } from "../monat/text.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { uhrzeitText, zeitpunktText } from "./text.ts";

type Heute = Daten<typeof ressourcen.betriebHeute>;
type Person = Heute["personen"][number];

/** With the date for a shift that began before today */
const seitText = (ms: number) =>
  tagInBerlin(ms) === tagInBerlin(Date.now()) ? uhrzeitText(ms) : zeitpunktText(ms);

const KARTE = "flex flex-col gap-3 rounded-xl border border-border p-4";
const SPRUNG = "inline-flex min-h-11 items-center text-primary underline md:min-h-8";

const STAND: Record<Person["stand"], (zeit: string) => string> = {
  arbeitet: (zeit) => m.betrieb_stand_arbeitet({ zeit }),
  pause: (zeit) => m.betrieb_stand_pause({ zeit }),
  gegangen: (zeit) => m.betrieb_stand_gegangen({ zeit }),
  abwesend: () => m.betrieb_stand_abwesend(),
  erwartet: (zeit) => m.betrieb_stand_erwartet({ zeit }),
  nicht_da: () => m.betrieb_stand_nicht_da(),
};

/** Days of people, each a jump to that day under Zeiten */
const Tage = (props: { titel: string; eintraege: Heute["offen"] }) => (
  <Show when={props.eintraege.length > 0}>
    <div>
      <h3 class="font-medium">{props.titel}</h3>
      <ul>
        <For each={props.eintraege}>
          {(eintrag) => (
            <li>
              <Link
                to="/zeiten"
                search={{ person: eintrag.nutzerId, datum: eintrag.tag }}
                class={SPRUNG}
              >
                {eintrag.name}, {kurzerTag(eintrag.tag)}
              </Link>
            </li>
          )}
        </For>
      </ul>
    </div>
  </Show>
);

const ZuTun = (props: { heute: Heute }) => {
  const id = createUniqueId();
  const nichts = () =>
    props.heute.offen.length === 0 &&
    props.heute.befunde.length === 0 &&
    props.heute.antraege === 0 &&
    props.heute.unbestaetigt.anzahl === 0;
  return (
    <section class={KARTE} aria-labelledby={id}>
      <h2 id={id} class="font-semibold text-[17px]">
        {m.betrieb_todo_titel()}
      </h2>
      <Show when={nichts()}>
        <p class="text-muted-foreground">{m.betrieb_todo_nichts()}</p>
      </Show>
      <Tage
        titel={m.betrieb_todo_offen({ anzahl: props.heute.offen.length })}
        eintraege={props.heute.offen}
      />
      <Tage
        titel={m.betrieb_todo_befunde({ anzahl: props.heute.befunde.length })}
        eintraege={props.heute.befunde}
      />
      <Show when={props.heute.antraege > 0}>
        <Link to="/abwesenheiten" class={SPRUNG}>
          {m.betrieb_todo_antraege({ anzahl: props.heute.antraege })}
        </Link>
      </Show>
      <Show when={props.heute.unbestaetigt.anzahl > 0}>
        <Link
          to="/monat"
          search={{ alle: true, monat: props.heute.unbestaetigt.monat }}
          class={SPRUNG}
        >
          {m.betrieb_todo_unbestaetigt({
            monat: monatText(props.heute.unbestaetigt.monat),
            anzahl: props.heute.unbestaetigt.anzahl,
          })}
        </Link>
      </Show>
    </section>
  );
};

const Stand = (props: { personen: Person[] }) => {
  const id = createUniqueId();
  return (
    <section class={KARTE} aria-labelledby={id}>
      <h2 id={id} class="font-semibold text-[17px]">
        {m.betrieb_heute_titel()}
      </h2>
      <ul class="divide-y divide-border">
        <For each={props.personen}>
          {(person) => (
            <li class="flex flex-wrap items-center justify-between gap-x-4">
              <Link to="/zeiten" search={{ person: person.nutzerId }} class={SPRUNG}>
                {person.name}
              </Link>
              <span class="text-muted-foreground">
                {STAND[person.stand](seitText(person.zeit ?? 0))}
              </span>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
};

/**
 * Today in the business (#138), for owner and planner on Heute: what there is to do, and where
 * everyone stands, by name. No history, no figures per person (§ 87 Abs. 1 Nr. 6 BetrVG).
 */
export const ImBetrieb = () => {
  // stamped at the terminal or asked for elsewhere while the app was out of sight
  const liste = abfrage(ressourcen.betriebHeute, { refetchOnWindowFocus: true });
  return (
    <>
      <Fehler text={liste.data.ok ? "" : m.laden_fehler()} />
      <Show when={daten(liste.data)}>
        {(heute) => (
          <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
            <ZuTun heute={heute()} />
            <Stand personen={heute().personen} />
          </div>
        )}
      </Show>
    </>
  );
};
