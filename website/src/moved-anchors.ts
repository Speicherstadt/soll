import type { MovedAnchors } from "@speicherstadt/docs";

/** Abschnitte, die auf andere Seiten umgezogen sind: Alte Links landen weiter richtig (check:dist prüft die Ziele). */
export const movedAnchors: MovedAnchors = {
  projektzeit: {
    stoppuhr: "stoppuhr#stoppuhr-und-buchungen",
    "am-handy": "stoppuhr#am-handy",
    "solo-woche": "stoppuhr#solo-woche",
    "buchungen-andern-bis-abgerechnet": "stoppuhr#buchungen-andern-bis-abgerechnet",
    stundennachweis: "auswertung#stundennachweis",
    auswertung: "auswertung#auswertung",
    auslastung: "auswertung#auslastung",
    "je-team": "auswertung#je-team",
    "je-person": "auswertung#je-person",
    "ohne-arbeitszeit": "auswertung#ohne-arbeitszeit",
    "ubergabe-an-haben": "haben",
    api: "entwicklung#interna",
  },
  installation: {
    releases: "entwicklung#releases",
  },
  stempeln: {
    "fur-entwickler": "entwicklung#interna",
  },
  abwesenheiten: {
    "fur-entwickler": "entwicklung#interna",
  },
  arbeitstag: {
    "fur-entwickler": "entwicklung#interna",
  },
  pruefung: {
    "fur-entwickler": "entwicklung#interna",
  },
  bereitschaft: {
    "fur-entwickler": "entwicklung#interna",
  },
  konten: {
    "fur-entwickler": "entwicklung#interna",
  },
  monatsabschluss: {
    "fur-entwickler": "entwicklung#interna",
  },
  terminal: {
    "fur-entwickler": "entwicklung#interna",
    "die-sun-nachricht-prufen": "entwicklung#interna",
    "web-nfc": "terminal#nfc-karten",
    "wach-und-von-selbst-gesund": "terminal#lauft-von-selbst",
  },
  dienstplan: {
    schnittstelle: "entwicklung#interna",
  },
  erinnerungen: {
    schnittstelle: "entwicklung#interna",
    "was-getestet-wird": "entwicklung#interna",
    sprache: "erinnerungen#einschalten",
    "web-push": "entwicklung#interna",
    "wie-es-funktioniert": "entwicklung#interna",
  },
  umzug: {
    "soll-csv": "umzug-excel#soll-csv",
    "excelcsv-mit-freien-spalten": "umzug-excel#excelcsv-mit-freien-spalten",
    clockodo: "umzug-clockodo#von-clockodo-zu-soll-umziehen",
    "clockodo-holen": "umzug-clockodo#clockodo-holen",
    "clockodo-mit": "umzug-clockodo#clockodo-mit",
    kimai: "umzug-kimai#von-kimai-zu-soll-umziehen",
    "kimai-holen": "umzug-kimai#kimai-holen",
    "kimai-mit": "umzug-kimai#kimai-mit",
    personio: "umzug-personio#von-personio-zu-soll-umziehen",
    "personio-holen": "umzug-personio#personio-holen",
    "personio-mit": "umzug-personio#personio-mit",
    moco: "umzug-moco#von-moco-zu-soll-umziehen",
    "moco-holen": "umzug-moco#moco-holen",
    "moco-mit": "umzug-moco#moco-mit",
    "papershift-planday-und-crewmeister":
      "umzug-schichtplaner#von-papershift-planday-oder-crewmeister-umziehen",
    "schichtplaner-holen": "umzug-schichtplaner#schichtplaner-holen",
    "schichtplaner-mit": "umzug-schichtplaner#schichtplaner-mit",
    "toggl-track-und-clockify": "umzug-toggl-clockify#von-toggl-oder-clockify-zu-soll-umziehen",
    "toggl-holen": "umzug-toggl-clockify#toggl-holen",
    "toggl-mit": "umzug-toggl-clockify#toggl-mit",
    "salden-zum-stichtag": "umzug-salden#salden-zum-stichtag-ubernehmen",
    werkzeuge: "umzug#dein-werkzeug",
  },
  datev: {
    lodas: "datev#herunterladen",
    "lohn-und-gehalt": "datev#herunterladen",
    quellen: "entwicklung#interna",
  },
  anmeldung: {
    betriebe: "anmeldung#konto-und-anmeldung",
    "was-nach-auen-sichtbar-ist": "anmeldung#passwort-andern-und-zurucksetzen",
  },
};
