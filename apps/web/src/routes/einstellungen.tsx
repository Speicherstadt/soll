import type { JSX } from "@solidjs/web";
import { Button, type Tab, Tabs } from "@soll/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/solid-router";
import { createMemo, createSignal, Show } from "solid-js";
import { DatevZuordnung } from "../datev/zuordnung.tsx";
import { knopfLink } from "../einrichtung/stil.ts";
import { BescheinigungEinstellung } from "../einstellungen/bescheinigung.tsx";
import { ModuleSchalter } from "../einstellungen/moduleSchalter.tsx";
import { Personen } from "../einstellungen/personen.tsx";
import { PruefungEinstellungen } from "../einstellungen/pruefung.tsx";
import { SollquelleEinstellung } from "../einstellungen/sollquelle.tsx";
import { einstellungenTab, einstellungenTabSetzen } from "../einstellungen/tab.ts";
import { TerminalGeraete } from "../einstellungen/terminalGeraete.tsx";
import { TerminalKarten } from "../einstellungen/terminalKarten.tsx";
import { TerminalPersonen } from "../einstellungen/terminalPersonen.tsx";
import { Erinnerungen } from "../erinnerungen/erinnerungen.tsx";
import { Anmeldung } from "../konto/anmeldung.tsx";
import { m } from "../paraglide/messages.js";
import { Darstellung } from "../rahmen/darstellung.tsx";
import { Fehler } from "../rahmen/karte.tsx";
import { Seite } from "../rahmen/seite.tsx";
import { abmeldenAusfuehren, aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { istInhaber } from "../sitzung/ziel.ts";
import { Zugaenge } from "../zugaenge/zugaenge.tsx";

const Karte = (props: { children: JSX.Element; voll?: boolean }) => (
  <div
    class={`flex min-w-0 flex-col rounded-xl border border-border bg-background p-5 ${
      props.voll ? "lg:col-span-2" : ""
    }`}
  >
    {props.children}
  </div>
);

const Einstellungen = () => {
  const navigate = useNavigate();
  const [fehler, setFehler] = createSignal("");
  const abmelden = async () => {
    const grund = await abmeldenAusfuehren();
    if (grund === "netz") return setFehler(m.fehler_netz());
    if (grund === "fehler") return setFehler(m.fehler_abmelden());
    setFehler("");
    await navigate({ to: "/anmelden" });
  };

  // the move from other tools writes everyone's records (S-701), and the Verfahrensdokumentation
  // describes the business's procedure (S-902): both the owner's
  const inhaber = () => {
    const betrieb = aktuellerBetrieb();
    return betrieb ? istInhaber(betrieb) : false;
  };
  // the terminal is the owner's: pairing tablets, PINs, QR codes (S-801) and NFC cards (S-802)
  const terminal = () => {
    const betrieb = aktuellerBetrieb();
    if (!betrieb?.module.terminal) return false;
    return istInhaber(betrieb);
  };
  const hatRolle = (...rollen: string[]) =>
    (aktuellerBetrieb()?.rolle ?? "").split(",").some((rolle) => rollen.includes(rolle.trim()));
  const arbeitszeit = () => Boolean(aktuellerBetrieb()?.module.arbeitszeit);
  const erinnerungenSichtbar = () => arbeitszeit() && hatRolle("inhaber", "planer", "mitarbeiter");
  const datevSichtbar = () => hatRolle("inhaber", "lohnbuero");
  // who may invite (mitglieder:einladen): the owner every role, the planner employees and externals
  const personenSichtbar = () => hatRolle("inhaber", "planer");

  // Stable Tab object references so <For> in Tabs never remounts active tabpanels on session refresh
  const betriebTab: Tab = {
    id: "betrieb",
    label: m.einstellungen_tab_betrieb(),
    inhalt: () => (
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div class="flex min-w-0 flex-col gap-5">
          <Karte>
            <ModuleSchalter />
          </Karte>
          <Show when={inhaber()}>
            <Karte>
              <PruefungEinstellungen />
            </Karte>
          </Show>
          <Show when={inhaber() && arbeitszeit()}>
            <Karte>
              <BescheinigungEinstellung />
            </Karte>
          </Show>
        </div>
        <div class="flex min-w-0 flex-col gap-5">
          <Show when={inhaber() && arbeitszeit()}>
            <Karte>
              <SollquelleEinstellung />
            </Karte>
          </Show>
          <Show when={erinnerungenSichtbar()}>
            <Karte>
              <Erinnerungen />
            </Karte>
          </Show>
        </div>
      </div>
    ),
  };

  const personenTab: Tab = {
    id: "personen",
    label: m.einstellungen_tab_personen(),
    inhalt: () => (
      <Karte>
        <Personen inhaber={inhaber()} />
      </Karte>
    ),
  };

  const terminalTab: Tab = {
    id: "terminal",
    label: m.einstellungen_tab_terminal(),
    inhalt: () => (
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div class="flex min-w-0 flex-col gap-5">
          <Karte>
            <TerminalGeraete />
          </Karte>
          <Karte>
            <TerminalKarten />
          </Karte>
        </div>
        <div class="flex min-w-0 flex-col gap-5">
          <Karte>
            <TerminalPersonen />
          </Karte>
        </div>
      </div>
    ),
  };

  const exportTab: Tab = {
    id: "export",
    label: m.einstellungen_tab_export(),
    inhalt: () => (
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <Show when={datevSichtbar()}>
          <div class="flex min-w-0 flex-col gap-5">
            <Karte>
              <DatevZuordnung />
            </Karte>
          </div>
        </Show>
        <Show when={inhaber()}>
          <div class="flex min-w-0 flex-col gap-5">
            <Karte>
              <section class="flex flex-col items-start gap-3">
                <h2 class="font-semibold">{m.umzug_titel()}</h2>
                <Link to="/umzug" class={knopfLink}>
                  {m.umzug_link()}
                </Link>
              </section>
            </Karte>
            <Karte>
              <section class="flex flex-col items-start gap-3">
                <h2 class="font-semibold">{m.verfahrensdoku_titel()}</h2>
                <p class="text-muted-foreground">{m.verfahrensdoku_link_text()}</p>
                <Link to="/verfahrensdoku" class={knopfLink}>
                  {m.verfahrensdoku_oeffnen()}
                </Link>
              </section>
            </Karte>
          </div>
        </Show>
      </div>
    ),
  };

  const kontoTab: Tab = {
    id: "konto",
    label: m.einstellungen_tab_konto(),
    inhalt: () => (
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <Karte>
          <Anmeldung />
        </Karte>
        <div class="flex min-w-0 flex-col gap-5">
          <Karte>
            <section class="flex flex-col gap-3">
              <h2 class="font-semibold">{m.darstellung_titel()}</h2>
              <Darstellung />
            </section>
          </Karte>
          <Karte>
            <section class="flex flex-col items-start gap-3">
              <h2 class="font-semibold">{m.konto_titel()}</h2>
              <div class="flex flex-wrap gap-2">
                <Link to="/export" class={knopfLink}>
                  {m.auskunft_titel()}
                </Link>
                <Button variant="outline" onClick={abmelden}>
                  {m.abmelden()}
                </Button>
              </div>
              <Fehler text={fehler()} />
            </section>
          </Karte>
        </div>
        <Karte voll>
          <Zugaenge />
        </Karte>
      </div>
    ),
  };

  const tabs = createMemo<Tab[]>(() => {
    const liste: Tab[] = [betriebTab];
    if (personenSichtbar()) liste.push(personenTab);
    if (terminal()) liste.push(terminalTab);
    if (datevSichtbar() || inhaber()) liste.push(exportTab);
    liste.push(kontoTab);
    return liste;
  });

  return (
    <Seite titel={m.nav_einstellungen()}>
      <Tabs
        label={m.nav_einstellungen()}
        tabs={tabs()}
        start={einstellungenTab()}
        onWechsel={einstellungenTabSetzen}
      />
    </Seite>
  );
};

export const Route = createFileRoute("/einstellungen")({ component: Einstellungen });
