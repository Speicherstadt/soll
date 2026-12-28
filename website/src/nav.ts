import { type Nav, titles as titlesOf } from "@speicherstadt/docs";
import { LANGUAGES } from "./site.ts";

/**
 * The sidebar: file without .md, then its name, also the title of a page without its own `title:`. A new page in docs/
 * is added here.
 */
export const nav: Nav = [
  ["index", "Soll"],
  ["ueberblick", "Alle Funktionen"],
  ["installation", "Installation"],
  ["einrichtung", "Einrichtung"],
  ["anmeldung", "Anmeldung, Rollen und Module"],
  ["stempeln", "Stempeln"],
  ["abwesenheiten", "Abwesenheiten"],
  ["terminal", "Terminal"],
  ["monatsabschluss", "Monatsabschluss und Prüfwert"],
  ["pruefexport", "Prüfexport und Auskunft"],
  ["verfahrensdokumentation", "Verfahrensdokumentation"],
  ["projektzeit", "Projektzeit"],
  ["erinnerungen", "Erinnerungen"],
  ["datev", "DATEV-Lohnexport"],
  ["umzug", "Umzug aus anderen Tools"],
  ["dienstplan", "Dienstplan"],
  ["api", "REST-API und MCP-Server"],
  {
    label: "Datenschutz",
    items: [
      ["infoblatt", "Infoblatt für Beschäftigte"],
      ["betriebsvereinbarung", "Vorlage Betriebsvereinbarung"],
      ["loeschkonzept", "Löschkonzept"],
    ],
  },
  ["regeln", "Regelwerk"],
  ["arbeitstag", "Arbeitstag aus Stempelungen"],
  ["pruefung", "Prüfung nach §§ 3 bis 5 ArbZG"],
  ["bereitschaft", "Bereitschaftsdienst und Rufbereitschaft"],
  ["nacht-sonntag", "Prüfung nach §§ 2, 6, 9 bis 11 ArbZG"],
  ["mindestlohn", "Mindestlohn, Aufzeichnung und Minijob"],
  ["jugend-mutterschutz", "Prüfung nach JArbSchG und MuSchG"],
  ["konten", "Soll, Ist und Konten"],
  ["zuschlaege", "Zuschläge nach § 3b EStG"],
  ["jahreswerte", "Jahreswerte"],
  ["feiertage", "Feiertage"],
  {
    label: "Entwicklung",
    items: [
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
