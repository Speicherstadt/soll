import { tagInBerlin } from "@soll/arbeitszeit";
import { createUniqueId, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { jePersonAn } from "../auslastung/auslastung.tsx";
import { knopfLink } from "../einrichtung/stil.ts";
import { dauerText, euroText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import { Fehler } from "../rahmen/karte.tsx";
import {
  type Auswertung,
  type AuswertungSuche,
  abfrageAus,
  frageText,
  gruppieren,
  ohneSatz,
  spanneVon,
} from "./auswertungDaten.ts";
import { AuswertungFilter } from "./auswertungFilter.tsx";
import { AuswertungListe } from "./auswertungListe.tsx";
import type { ProjektQuelle } from "./quelle.ts";

/** Hours, and for whoever keeps the orders the amount and what is still open */
const Summen = (props: { auswertung: Auswertung }) => {
  const euro = (cent: number | undefined) => euroText(cent ?? 0, getLocale());
  const wert = "font-mono font-semibold text-[20px] tabular-nums";
  return (
    <dl class="flex flex-wrap gap-x-8 gap-y-2" data-testid="auswertung-summen">
      <div>
        <dt class="text-[12px] text-muted-foreground">{m.auswertung_stunden()}</dt>
        <dd class={wert}>{dauerText(props.auswertung.summe.minuten)}</dd>
      </div>
      <Show when={props.auswertung.summe.cent !== undefined}>
        <div>
          <dt class="text-[12px] text-muted-foreground">{m.auswertung_betrag()}</dt>
          <dd class={wert}>{euro(props.auswertung.summe.cent)}</dd>
          <Show when={ohneSatz(props.auswertung.buchungen)}>
            <dd class="text-[12px] text-muted-foreground">{m.auswertung_nicht_hinterlegt()}</dd>
          </Show>
        </div>
        <div>
          <dt class="text-[12px] text-muted-foreground">{m.auswertung_offen()}</dt>
          <dd class={wert}>{euro(props.auswertung.summe.offenCent)}</dd>
        </div>
      </Show>
    </dl>
  );
};

/** CSV of the selection; the time sheet as PDF only for one customer, else why not */
const Export = (props: { frage: string; mitKunde: boolean }) => (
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
  return (
    <section aria-labelledby={`${id}-titel`} class="flex flex-col gap-4">
      <h2 id={`${id}-titel`} class="sr-only">
        {m.projekte_tab_auswertung()}
      </h2>
      <p class="text-muted-foreground">{m.auswertung_text()}</p>
      <AuswertungFilter
        quelle={props.quelle}
        suche={props.suche}
        spanne={spanneVon(props.suche, heute)}
        mitPerson={mitPerson()}
        setze={props.setze}
      />
      <Export frage={frageText(frage())} mitKunde={props.suche.kunde !== undefined} />
      <Loading>
        <Fehler text={antwort.data.ok ? "" : m.laden_fehler()} />
        <Show when={auswertung()}>
          {(a) => (
            <>
              <Summen auswertung={a()} />
              <Show
                when={a().buchungen.length > 0}
                fallback={<p class="text-muted-foreground">{m.auswertung_leer()}</p>}
              >
                <AuswertungListe
                  gruppen={gruppieren(a().buchungen)}
                  mitGeld={a().summe.cent !== undefined}
                />
              </Show>
            </>
          )}
        </Show>
      </Loading>
    </section>
  );
};
