import { type Nav, titles as titlesOf } from "@speicherstadt/docs";
import { LANGUAGES } from "./site.ts";

/**
 * The sidebar: file without .md, then its name, also the title of a page without its own `title:`. A new page in docs/
 * is added here.
 */
export const nav: Nav = [
  ["index", "Soll"],
  ["ueberblick", "Dokumentation"],
  {
    label: "Einrichten",
    items: [
      ["installation", "Installation"],
      ["einrichtung", "Einrichtung"],
      ["anmeldung", "Anmeldung, Rollen und Module"],
      ["terminal", "Terminal"],
      ["umzug", "Umzug aus anderen Tools"],
    ],
  },
  {
    label: "Benutzen",
    items: [
      ["stempeln", "Stempeln"],
      ["abwesenheiten", "Abwesenheiten"],
      ["dienstplan", "Dienstplan"],
      ["monatsabschluss", "Monatsabschluss und Prüfwert"],
      ["erinnerungen", "Erinnerungen"],
      ["datev", "DATEV-Lohnexport"],
    ],
  },
  {
    label: "Projektzeit",
    items: [
      ["projektzeit", "Kunden, Aufträge, Sätze"],
      ["stoppuhr", "Stoppuhr"],
      ["auswertung", "Auswertung und Nachweis"],
      ["haben", "Übergabe an Haben"],
    ],
  },
  {
    label: "Nachweise und Datenschutz",
    items: [
      ["pruefexport", "Prüfexport und Auskunft"],
      ["verfahrensdokumentation", "Verfahrensdokumentation"],
      ["infoblatt", "Infoblatt für Beschäftigte"],
      ["betriebsvereinbarung", "Vorlage Betriebsvereinbarung"],
      ["loeschkonzept", "Löschkonzept"],
    ],
  },
  {
    label: "Regeln und Prüfung",
    items: [
      ["regeln", "Regelwerk"],
      ["arbeitstag", "Arbeitstag aus Stempelungen"],
      ["pruefung", "§§ 3 bis 5 ArbZG"],
      ["bereitschaft", "Bereitschaft und Rufbereitschaft"],
      ["nacht-sonntag", "Nacht, Sonn- und Feiertage"],
      ["mindestlohn", "Mindestlohn und Minijob"],
      ["jugend-mutterschutz", "Jugend- und Mutterschutz"],
    ],
  },
  {
    label: "Rechnen",
    items: [
      ["konten", "Soll, Ist und Konten"],
      ["zuschlaege", "Zuschläge nach § 3b EStG"],
      ["feiertage", "Feiertage"],
      ["jahreswerte", "Jahreswerte"],
    ],
  },
  {
    label: "Entwicklung",
    items: [
      ["api", "REST-API und MCP-Server"],
      ["entwicklung", "Aufbau und Befehle"],
      ["mitwirken", "Mitwirken"],
      ["roadmap", "Roadmap"],
      ["demo", "Demo-Daten"],
      ["audit-kette", "Audit-Kette und Prüfwert"],
      ["gesetzeswaechter", "Gesetzeswächter"],
    ],
  },
];

export const titles = titlesOf(nav, Object.keys(LANGUAGES));
