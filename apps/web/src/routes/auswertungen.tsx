import { createFileRoute } from "@tanstack/solid-router";
import { Loading, Show } from "solid-js";
import { abfrage } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { AuslastungBereich, GebuchtBereich } from "../auslastung/auslastung.tsx";
import { DatevExport } from "../datev/export.tsx";
import { m } from "../paraglide/messages.js";
import { hatAuslastung, hatAuswertungen, hatDatev, hatGebucht } from "../rahmen/auswertungen.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { Leer, Seite } from "../rahmen/seite.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";

/** The payroll export once the server has answered that the person may take it */
const Datev = () => {
  const datev = abfrage(ressourcen.datev);
  return (
    <Show when={datev.data.ok} fallback={<Fehler text={m.laden_fehler()} />}>
      <DatevExport />
    </Show>
  );
};

/** Who opens the address without anything there for them reads why (#216) */
const NichtsHier = () => (
  <Show when={aktuellerBetrieb()} fallback={<Fehler text={m.laden_fehler()} />}>
    {(betrieb) => (
      <Leer
        text={
          betrieb().module.projektzeit ? m.auswertungen_leer_person() : m.auswertungen_leer_lohn()
        }
      />
    )}
  </Show>
);

/**
 * Evaluations and exports: the utilisation of project time (S-604), without Arbeitszeit one's own
 * booked time instead (#146), and the DATEV payroll export for owner and payroll (S-308);
 * the server refuses each to whoever may not see it
 */
const Auswertungen = () => {
  const mitAuslastung = () => hatAuslastung(aktuellerBetrieb());
  return (
    <Seite titel={m.nav_auswertungen()}>
      <Show when={hatAuswertungen(aktuellerBetrieb())} fallback={<NichtsHier />}>
        <div class="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
          <Show when={hatGebucht(aktuellerBetrieb())}>
            <div class="min-w-0 xl:col-span-12">
              <GebuchtBereich />
            </div>
          </Show>
          <Show when={mitAuslastung()}>
            <div class="min-w-0 xl:col-span-7 only:xl:col-span-12">
              <AuslastungBereich />
            </div>
          </Show>
          <Show when={hatDatev(aktuellerBetrieb())}>
            <Loading>
              <div class={mitAuslastung() ? "min-w-0 xl:col-span-5" : "min-w-0 xl:col-span-12"}>
                <Datev />
              </div>
            </Loading>
          </Show>
        </div>
      </Show>
    </Seite>
  );
};

export const Route = createFileRoute("/auswertungen")({ component: Auswertungen });
