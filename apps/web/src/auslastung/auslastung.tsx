import type { JSX } from "@solidjs/web";
import { type Monat, monatVon, plusMonate, tagInBerlin } from "@soll/arbeitszeit";
import { createSignal, createUniqueId, Loading, Show, untrack } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { Auswahl } from "../monat/auswahl.tsx";
import { m } from "../paraglide/messages.js";
import { verwaltetAuslastung } from "../rahmen/auswertungen.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { AuslastungPersonenChart } from "./auslastungChart.tsx";
import { AuslastungWerte, GebuchtWerte } from "./balken.tsx";
import { PersonenTabelle } from "./personen.tsx";
import { JePersonSchalter } from "./schalter.tsx";
import { teamZustand } from "./zustand.ts";

const verwaltet = () => verwaltetAuslastung(aktuellerBetrieb());

export const jePersonAn = () => (aktuellerBetrieb()?.auswertungJePersonSeit ?? null) !== null;

/** The team's month: the numbers, or why there are none (too few people, a running month) */
const Team = (props: { monat: Monat }) => {
  const team = abfrage(() => ressourcen.auslastung(props.monat));
  const zustand = () => teamZustand(team.data);
  const werte = () => {
    const z = zustand();
    return z.art === "werte" ? z.werte : null;
  };
  const mindestens = () => {
    const z = zustand();
    return z.art === "zu_klein" ? z.mindestens : null;
  };
  return (
    <>
      <Show when={werte()}>{(w) => <AuslastungWerte werte={w()} />}</Show>
      <Show when={mindestens()}>
        {(anzahl) => (
          <p class="text-muted-foreground">
            {m.auslastung_zu_klein({ mindestens: String(anzahl()) })}
          </p>
        )}
      </Show>
      <Show when={zustand().art === "monat_laeuft"}>
        <p class="text-muted-foreground">{m.auslastung_monat_laeuft()}</p>
      </Show>
      <Fehler text={zustand().art === "fehler" ? m.laden_fehler() : ""} />
    </>
  );
};

/** Every person of the month, while the business has switched it on */
const Personen = (props: { monat: Monat }) => {
  const personen = abfrage(() => ressourcen.auslastungPersonen(props.monat));
  const liste = () => daten(personen.data)?.personen ?? [];
  return (
    <>
      <AuslastungPersonenChart personen={liste()} />
      <PersonenTabelle personen={liste()} />
      <Fehler text={personen.data.ok ? "" : m.laden_fehler()} />
    </>
  );
};

/** One's own month, while the business has switched the view per person on */
const Eigene = (props: { monat: Monat }) => {
  const ich = abfrage(() => ressourcen.auslastungIch(props.monat));
  return (
    <>
      <Show when={daten(ich.data)?.eigene}>{(eigene) => <AuslastungWerte werte={eigene()} />}</Show>
      <Fehler text={ich.data.ok ? "" : m.laden_fehler()} />
    </>
  );
};

/** One's own booked month, where the business records no working time (#146) */
const Gebucht = (props: { monat: Monat }) => {
  const gebucht = abfrage(() => ressourcen.auslastungGebucht(props.monat));
  return (
    <>
      <Show when={daten(gebucht.data)?.eigene}>
        {(eigene) => <GebuchtWerte werte={eigene()} />}
      </Show>
      <Fehler text={gebucht.data.ok ? "" : m.laden_fehler()} />
    </>
  );
};

/** The frame of a month on Auswertungen: title, what it shows, the month to choose, its content */
const Monatsbereich = (props: {
  titel: string;
  text: string;
  zuerst: Monat;
  children: (monat: () => Monat) => JSX.Element;
}) => {
  const id = createUniqueId();
  const [monat, setMonat] = createSignal<Monat>(untrack(() => props.zuerst));
  return (
    <section
      aria-labelledby={`${id}-titel`}
      class="flex h-full min-w-0 flex-col gap-4 rounded-xl border border-border bg-background p-5"
    >
      <h2 id={`${id}-titel`} class="font-semibold">
        {props.titel}
      </h2>
      <p class="text-muted-foreground">{props.text}</p>
      <Auswahl
        personen={[]}
        nutzerId={undefined}
        monat={monat()}
        onPerson={() => undefined}
        onMonat={setMonat}
      />
      <Loading>{props.children(monat)}</Loading>
    </section>
  );
};

const dieserMonat = (): Monat => monatVon(tagInBerlin(Date.now()));

/**
 * The utilisation of a month (S-604) on Auswertungen: for owner and planner the team, the switch
 * of the view per person and, while it is on, every person; for everyone else, while it is on,
 * their own month. The month before this one first: the team view only shows months that ended.
 */
export const AuslastungBereich = () => (
  <Monatsbereich
    titel={m.auslastung_titel()}
    text={verwaltet() ? m.auslastung_text_team() : m.auslastung_text_eigene()}
    zuerst={plusMonate(dieserMonat(), -1)}
  >
    {(monat) => (
      <Show when={verwaltet()} fallback={<Eigene monat={monat()} />}>
        <h3 class="font-medium">{m.auslastung_team()}</h3>
        <Team monat={monat()} />
        <JePersonSchalter />
        <Show when={jePersonAn()}>
          <h3 class="font-medium">{m.auslastung_personen()}</h3>
          <Personen monat={monat()} />
        </Show>
      </Show>
    )}
  </Monatsbereich>
);

/** One's own booked time of a month (#146), the running one first: nobody else is in it */
export const GebuchtBereich = () => (
  <Monatsbereich
    titel={m.auslastung_gebucht_titel()}
    text={m.auslastung_gebucht_text()}
    zuerst={dieserMonat()}
  >
    {(monat) => <Gebucht monat={monat()} />}
  </Monatsbereich>
);
