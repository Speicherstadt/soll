import { type Tab, Tabs } from "@soll/ui";
import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { Loading, untrack } from "solid-js";
import { Haben } from "../haben/haben.tsx";
import { m } from "../paraglide/messages.js";
import { Auftraege } from "../projekte/auftraege.tsx";
import { ProjektAuswertung } from "../projekte/auswertung.tsx";
import { type AuswertungSuche, STAENDE, type Stand } from "../projekte/auswertungDaten.ts";
import { Kunden } from "../projekte/kunden.tsx";
import { projektQuelle } from "../projekte/quelle.ts";
import { Saetze } from "../projekte/saetze.tsx";
import { Taetigkeiten } from "../projekte/taetigkeiten.tsx";
import { ProjekteUebersicht } from "../projekte/uebersicht.tsx";
import { Fehler } from "../rahmen/karte.tsx";
import { Seite } from "../rahmen/seite.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { Stundennachweise } from "../stundennachweis/nachweise.tsx";

const hatRolle = (...rollen: string[]) =>
  (aktuellerBetrieb()?.rolle ?? "").split(",").some((rolle) => rollen.includes(rolle.trim()));

/** Owner and planner keep customers, orders, activities and rates (rollen.ts on the server) */
const verwaltet = () => hatRolle("inhaber", "planer");

/**
 * Projekte: orders and activities for everyone who books project time; customers and hourly rates
 * for owner and planner (S-601); the Stundennachweis for everyone who books (S-605); the link to
 * Haben for owner and planner, its access for the owner (S-606); the evaluation for everyone who
 * books, with money for owner and planner (#140)
 */
const Projekte = () => {
  const suche = Route.useSearch();
  const navigate = useNavigate();
  const setze = (teil: Suche | ((alt: Suche) => Suche)) =>
    // from the router's search, not the last render's: two quick steps keep both
    void navigate({
      to: "/projekte",
      search: (alt) => ({ ...alt, ...(typeof teil === "function" ? teil(alt) : teil) }),
      replace: true,
    });
  // the role as the session had it when the page opened: the root route loads it before any page
  const quelle = projektQuelle(untrack(verwaltet));
  const inhaber = untrack(() => hatRolle("inhaber"));
  const tabs: Tab[] = [
    {
      id: "auftraege",
      label: m.projekte_tab_auftraege(),
      inhalt: () => <Auftraege quelle={quelle} />,
    },
    ...(quelle.verwalten
      ? [{ id: "kunden", label: m.projekte_tab_kunden(), inhalt: () => <Kunden quelle={quelle} /> }]
      : []),
    {
      id: "taetigkeiten",
      label: m.projekte_tab_taetigkeiten(),
      inhalt: () => <Taetigkeiten quelle={quelle} />,
    },
    ...(quelle.verwalten
      ? [{ id: "saetze", label: m.projekte_tab_saetze(), inhalt: () => <Saetze quelle={quelle} /> }]
      : []),
    {
      id: "auswertung",
      label: m.projekte_tab_auswertung(),
      inhalt: () => <ProjektAuswertung quelle={quelle} suche={suche()} setze={setze} />,
    },
    {
      id: "nachweise",
      label: m.projekte_tab_nachweise(),
      inhalt: () => <Stundennachweise projekte={quelle} />,
    },
    ...(quelle.verwalten
      ? [
          {
            id: "haben",
            label: m.projekte_tab_haben(),
            inhalt: () => <Haben projekte={quelle} inhaber={inhaber} />,
          },
        ]
      : []),
  ];
  return (
    <Seite titel={m.nav_projekte()}>
      <Loading>
        <Fehler text={quelle.fehler() ? m.laden_fehler() : ""} />
        <ProjekteUebersicht quelle={quelle} />
        <Tabs
          label={m.projekte_tabs()}
          tabs={tabs}
          start={suche().reiter}
          onWechsel={(reiter) => setze({ reiter })}
        />
      </Loading>
    </Seite>
  );
};

/** The tab and what the evaluation shows stand in the address (#140): a link opens them */
type Suche = AuswertungSuche & { reiter?: string | undefined };

const text = (wert: unknown) => (typeof wert === "string" && wert !== "" ? wert : undefined);

export const Route = createFileRoute("/projekte")({
  component: Projekte,
  validateSearch: (suche: Record<string, unknown>): Suche => {
    const stand = STAENDE.find((s) => s === suche.stand) as Stand | undefined;
    const werte = {
      reiter: text(suche.reiter),
      von: text(suche.von),
      bis: text(suche.bis),
      kunde: text(suche.kunde),
      auftrag: text(suche.auftrag),
      taetigkeit: text(suche.taetigkeit),
      person: text(suche.person),
      stand,
    };
    return Object.fromEntries(Object.entries(werte).filter(([, wert]) => wert !== undefined));
  },
});
