import { tagInBerlin } from "@soll/arbeitszeit";
import { Button, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { createUniqueId, For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { jePersonAn } from "../auslastung/auslastung.tsx";
import { knopfLink } from "../einrichtung/stil.ts";
import { dauerText, euroText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import { Fehler } from "../rahmen/karte.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { AuswertungChart } from "./auswertungChart.tsx";
import {
  type Auswertung,
  type AuswertungSuche,
  abfrageAus,
  frageText,
  gruppieren,
  jePerson,
  ohneSatz,
  spanneVon,
  zuruecksetzen,
} from "./auswertungDaten.ts";
import { AuswertungFilter, AuswertungMonat } from "./auswertungFilter.tsx";
import { AuswertungListe, Summe } from "./auswertungListe.tsx";
import { verlaufSichtbar } from "./auswertungVerlauf.ts";
import type { ProjektQuelle } from "./quelle.ts";

/**
 * Hours, and for whoever keeps the orders the amount and what is still open; a booking without a
 * rate is never billed, so it is missing from both amounts. Read out when a filter changes them.
 */
const Summen = (props: { auswertung: Auswertung }) => {
  const euro = (cent: number | undefined) => euroText(cent ?? 0, getLocale());
  const wert = "font-mono font-semibold text-[20px] tabular-nums";
  const Fehlt = () => (
    <Show when={ohneSatz(props.auswertung.buchungen)}>
      <dd class="text-[12px] text-muted-foreground">{m.auswertung_nicht_hinterlegt()}</dd>
    </Show>
  );
  return (
    <dl class="flex flex-wrap gap-x-8 gap-y-2" aria-live="polite" data-testid="auswertung-summen">
      <div>
        <dt class="text-[12px] text-muted-foreground">{m.auswertung_stunden()}</dt>
        <dd dir="ltr" class={wert}>
          {dauerText(props.auswertung.summe.minuten)}
        </dd>
      </div>
      <Show when={props.auswertung.summe.cent !== undefined}>
        <div>
          <dt class="text-[12px] text-muted-foreground">{m.auswertung_betrag()}</dt>
          <dd dir="ltr" class={wert}>
            {euro(props.auswertung.summe.cent)}
          </dd>
          <Fehlt />
        </div>
        <div>
          <dt class="text-[12px] text-muted-foreground">{m.auswertung_offen()}</dt>
          <dd dir="ltr" class={wert}>
            {euro(props.auswertung.summe.offenCent)}
          </dd>
          <Fehlt />
        </div>
      </Show>
    </dl>
  );
};

/** Hours and amount per person: only while the evaluation per person is on (BetrVG § 87) */
const JePerson = (props: { auswertung: Auswertung }) => (
  <Table beschriftung={m.auswertung_je_person()}>
    <Thead>
      <Tr>
        <Th>{m.nachweis_person()}</Th>
        <Th class="text-end">{m.auswertung_stunden()}</Th>
      </Tr>
    </Thead>
    <Tbody>
      <For each={jePerson(props.auswertung.buchungen)}>
        {(person) => (
          <Tr>
            <Td class="py-1.5">{person.name}</Td>
            <Td class="py-1.5">
              <span class="flex justify-end">
                <Summe {...person} mitGeld={props.auswertung.summe.cent !== undefined} />
              </span>
            </Td>
          </Tr>
        )}
      </For>
    </Tbody>
  </Table>
);

/** CSV of the selection; the time sheet as PDF only for one customer, else why not; reset */
const Export = (props: {
  frage: string;
  mitKunde: boolean;
  zuruecksetzen: (() => void) | undefined;
}) => (
  <div class="flex flex-wrap items-center gap-2">
    <a class={knopfLink} href={`${PFAD.auswertung}/csv?${props.frage}`} download>
      {m.auswertung_csv()}
    </a>
    <Show
      when={props.mitKunde}
      fallback={<span class="text-[12px] text-muted-foreground">{m.auswertung_pdf_kunde()}</span>}
    >
      <a class={knopfLink} href={`${PFAD.auswertung}/pdf?${props.frage}`} download>
        {m.auswertung_pdf()}
      </a>
    </Show>
    <Show when={props.zuruecksetzen}>
      {(weg) => (
        <Button variant="ghost" onClick={() => weg()()}>
          {m.auswertung_zuruecksetzen()}
        </Button>
      )}
    </Show>
  </div>
);

/**
 * The evaluation of project time under Projekte (#140): the finished bookings of a span, filtered,
 * grouped customer → order → booking, with CSV and PDF of the same selection. What it shows stands
 * in the address, so a link from an order opens it and reloading keeps it.
 */
export const ProjektAuswertung = (props: {
  quelle: ProjektQuelle;
  suche: AuswertungSuche;
  setze: (teil: AuswertungSuche) => void;
}) => {
  const id = createUniqueId();
  const heute = tagInBerlin(Date.now());
  const mitPerson = () => props.quelle.verwalten && jePersonAn();
  const frage = () => abfrageAus(props.suche, heute, mitPerson());
  const antwort = abfrage(() => ressourcen.auswertung(frage()));
  const auswertung = () => daten(antwort.data) ?? null;
  const ohneFilter = () => {
    const suche = zuruecksetzen(props.suche);
    return suche ? () => props.setze(suche) : undefined;
  };
  return (
    <section aria-labelledby={`${id}-titel`} class="flex flex-col gap-4">
      <h2 id={`${id}-titel`} class="sr-only">
        {m.projekte_tab_auswertung()}
      </h2>
      <p class="text-muted-foreground">{m.auswertung_text()}</p>
      <AuswertungMonat spanne={spanneVon(props.suche, heute)} setze={props.setze} />
      {/* the sums first: on a phone they show without scrolling, the filters folded below */}
      <Loading>
        <Fehler text={antwort.data.ok ? "" : m.laden_fehler()} />
        <Show when={auswertung()}>
          {(a) => (
            <>
              <Summen auswertung={a()} />
              <Show
                when={verlaufSichtbar(a().buchungen, aktuellerBetrieb()?.nutzerId, jePersonAn())}
              >
                <AuswertungChart auswertung={a()} />
              </Show>
              <Show when={mitPerson() && a().buchungen.length > 0}>
                <JePerson auswertung={a()} />
              </Show>
            </>
          )}
        </Show>
      </Loading>
      <AuswertungFilter
        quelle={props.quelle}
        suche={props.suche}
        spanne={spanneVon(props.suche, heute)}
        mitPerson={mitPerson()}
        setze={props.setze}
      />
      <Export
        frage={frageText(frage())}
        mitKunde={props.suche.kunde !== undefined}
        zuruecksetzen={ohneFilter()}
      />
      <Loading>
        <Show when={auswertung()}>
          {(a) => (
            <Show
              when={a().buchungen.length > 0}
              fallback={<p class="text-muted-foreground">{m.auswertung_leer()}</p>}
            >
              <AuswertungListe
                gruppen={gruppieren(a().buchungen)}
                mitGeld={a().summe.cent !== undefined}
              />
            </Show>
          )}
        </Show>
      </Loading>
    </section>
  );
};
