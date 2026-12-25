import * as auskunft from "../routes/auskunft.ts";
import * as betrieb from "../routes/betrieb.ts";
import * as einladungen from "../routes/einladungen.ts";
import * as einrichtung from "../routes/einrichtung.ts";
import * as mitglieder from "../routes/mitglieder.ts";
import * as passkeys from "../routes/passkeys.ts";
import * as passwort from "../routes/passwort.ts";
import * as personen from "../routes/personen.ts";
import * as pruefen from "../routes/pruefen.ts";
import * as standorte from "../routes/standorte.ts";
import * as zugaenge from "../routes/zugaenge.ts";
import type { Operation } from "./dokument.ts";

const V1 = "/api/v1";

/** The routes outside the modules: public ones, the business, its setup, invitations, tokens */
export const ALLGEMEIN: readonly Operation[] = [
  {
    methode: "get",
    pfad: `${V1}/openapi.json`,
    zusammenfassung: "Diese Beschreibung der API (OpenAPI 3.1)",
    bereich: "Öffentlich",
    oeffentlich: true,
  },
  {
    methode: "get",
    pfad: `${V1}/anmeldung`,
    zusammenfassung:
      "Ob sich ein Konto ohne Einladung anlegen lässt und ob ein Link zum Zurücksetzen per Mail kommt",
    bereich: "Öffentlich",
    oeffentlich: true,
  },
  {
    methode: "get",
    pfad: `${V1}/einladung/:token`,
    zusammenfassung: "Eine Einladung lesen: Betrieb, Name und Rolle",
    bereich: "Öffentlich",
    oeffentlich: true,
  },
  {
    methode: "post",
    pfad: `${V1}/einladung/:token/annehmen`,
    zusammenfassung: "Eine Einladung mit Benutzername und Passwort annehmen",
    bereich: "Öffentlich",
    koerper: einladungen.annehmenSchema,
    oeffentlich: true,
  },
  {
    methode: "get",
    pfad: `${V1}/passwort/:token`,
    zusammenfassung: "Einen Link zum Zurücksetzen lesen: womit sich die Person anmeldet",
    bereich: "Öffentlich",
    oeffentlich: true,
  },
  {
    methode: "post",
    pfad: `${V1}/passwort/:token`,
    zusammenfassung: "Mit einem Link ein neues Passwort setzen",
    bereich: "Öffentlich",
    koerper: passwort.setzenSchema,
    oeffentlich: true,
  },
  {
    methode: "post",
    pfad: `${V1}/passwort-vergessen`,
    zusammenfassung:
      "Einen Link zum Zurücksetzen per Mail anfordern; die Antwort sagt nie, ob es ein Konto gibt",
    bereich: "Öffentlich",
    koerper: passwort.vergessenSchema,
    oeffentlich: true,
  },
  {
    methode: "get",
    pfad: `${V1}/ics/:datei`,
    zusammenfassung: "Der Kalender-Feed einer Person (iCalendar), mit ihrem geheimen Token",
    bereich: "Öffentlich",
    oeffentlich: true,
  },
  {
    methode: "post",
    pfad: `${V1}/pruefen`,
    zusammenfassung: "Einen Prüfwert von einem Stundenzettel prüfen",
    bereich: "Öffentlich",
    koerper: pruefen.pruefSchema,
    oeffentlich: true,
  },
  {
    methode: "get",
    pfad: `${V1}/betrieb`,
    zusammenfassung: "Der Betrieb des Aufrufs mit Rolle, Rechten und Modulen",
    bereich: "Betrieb",
  },
  {
    methode: "patch",
    pfad: `${V1}/betrieb/module`,
    zusammenfassung: "Module ein- und ausschalten (Inhaber)",
    bereich: "Betrieb",
    koerper: betrieb.moduleSchema,
  },
  {
    methode: "get",
    pfad: `${V1}/betrieb/pruefung`,
    zusammenfassung:
      "Die Einstellungen der Prüfung: Branche, Ausnahme für Sonntage, Ausgleichszeitraum",
    bereich: "Betrieb",
  },
  {
    methode: "put",
    pfad: `${V1}/betrieb/pruefung`,
    zusammenfassung: "Die Einstellungen der Prüfung ändern (Inhaber)",
    bereich: "Betrieb",
    koerper: betrieb.pruefungSchema,
  },
  {
    methode: "get",
    pfad: `${V1}/personen/:nutzerId/angaben`,
    zusammenfassung:
      "Was die Regeln von einer Person brauchen: Geburtsdatum, Wechselschicht, Abruf, Mutterschutz (Inhaber)",
    bereich: "Betrieb",
  },
  {
    methode: "put",
    pfad: `${V1}/personen/:nutzerId/angaben`,
    zusammenfassung: "Die Angaben einer Person für die Prüfung ändern (Inhaber)",
    bereich: "Betrieb",
    koerper: personen.angabenSchema,
  },
  {
    methode: "delete",
    pfad: `${V1}/betrieb/hinweis`,
    zusammenfassung: "Den Hinweis auf die eingeschaltete Arbeitszeit bestätigen (Inhaber)",
    bereich: "Betrieb",
  },
  {
    methode: "get",
    pfad: `${V1}/auskunft`,
    zusammenfassung: "Auskunft nach Art. 15 DSGVO als JSON",
    bereich: "Betrieb",
    abfrage: auskunft.abfrageSchema,
  },
  {
    methode: "put",
    pfad: `${V1}/einrichtung/betrieb`,
    zusammenfassung: "Angaben zum Betrieb in der Einrichtung",
    bereich: "Einrichtung",
    koerper: einrichtung.betriebSchema,
  },
  {
    methode: "post",
    pfad: `${V1}/einrichtung/abschliessen`,
    zusammenfassung: "Die Einrichtung abschließen",
    bereich: "Einrichtung",
  },
  {
    methode: "get",
    pfad: `${V1}/standorte`,
    zusammenfassung: "Die Standorte des Betriebs",
    bereich: "Einrichtung",
  },
  {
    methode: "post",
    pfad: `${V1}/standorte`,
    zusammenfassung: "Einen Standort anlegen",
    bereich: "Einrichtung",
    koerper: standorte.standortSchema,
  },
  {
    methode: "delete",
    pfad: `${V1}/standorte/:standortId`,
    zusammenfassung: "Einen Standort entfernen",
    bereich: "Einrichtung",
  },
  {
    methode: "post",
    pfad: `${V1}/einladungen`,
    zusammenfassung: "Eine Person per Link einladen (nur mit Sitzung)",
    bereich: "Einrichtung",
    koerper: einladungen.einladenSchema,
  },
  {
    methode: "post",
    pfad: `${V1}/einladungen/liste`,
    zusammenfassung: "Eine Liste von Personen auf einmal einladen (nur mit Sitzung)",
    bereich: "Einrichtung",
    koerper: einladungen.listeSchema,
  },
  {
    methode: "get",
    pfad: `${V1}/einladungen`,
    zusammenfassung: "Die offenen Einladungen: wer, Rolle, bis wann und von wem, ohne ihren Link",
    bereich: "Einrichtung",
  },
  {
    methode: "delete",
    pfad: `${V1}/einladungen/:einladungId`,
    zusammenfassung:
      "Eine offene Einladung widerrufen; ihr Link gilt sofort nicht mehr (nur mit Sitzung)",
    bereich: "Einrichtung",
  },
  {
    methode: "get",
    pfad: `${V1}/mitglieder`,
    zusammenfassung: "Die Personen des Betriebs mit Name und Rolle, ohne E-Mail-Adresse",
    bereich: "Einrichtung",
  },
  {
    methode: "post",
    pfad: `${V1}/mitglieder/:nutzerId/passwortlink`,
    zusammenfassung:
      "Einen Link erzeugen, mit dem eine Person ihr Passwort zurücksetzt (Inhaber, nur mit Sitzung)",
    bereich: "Einrichtung",
  },
  {
    methode: "put",
    pfad: `${V1}/mitglieder/:nutzerId/rolle`,
    zusammenfassung:
      "Die Rolle einer Person ändern: Inhaber jede, Planer nur zwischen Mitarbeiter und Extern (nur mit Sitzung)",
    bereich: "Einrichtung",
    koerper: mitglieder.rolleSchema,
  },
  {
    methode: "put",
    pfad: `${V1}/mitglieder/:nutzerId/austritt`,
    zusammenfassung:
      "Den letzten Tag einer Person im Betrieb eintragen oder ändern (Inhaber, nur mit Sitzung)",
    bereich: "Einrichtung",
    koerper: mitglieder.austrittSchema,
  },
  {
    methode: "delete",
    pfad: `${V1}/mitglieder/:nutzerId/austritt`,
    zusammenfassung: "Den Austritt einer Person zurücknehmen (Inhaber, nur mit Sitzung)",
    bereich: "Einrichtung",
  },
  {
    methode: "put",
    pfad: `${V1}/mitglieder/:nutzerId/stempelausnahme`,
    zusammenfassung:
      "Ab heute „stempelt nicht“ für eine Person, die nur Inhaber ist, sonst 409 nur_inhaber (Inhaber, nur mit Sitzung)",
    bereich: "Einrichtung",
  },
  {
    methode: "delete",
    pfad: `${V1}/mitglieder/:nutzerId/stempelausnahme`,
    zusammenfassung:
      "„Stempelt nicht“ beenden: Ab heute gilt die Person wieder wie jede andere (Inhaber, nur mit Sitzung)",
    bereich: "Einrichtung",
  },
  {
    methode: "post",
    pfad: `${V1}/konto/passwort`,
    zusammenfassung: "Das eigene Passwort ändern; andere Sitzungen enden (nur mit Sitzung)",
    bereich: "Betrieb",
    koerper: passwort.aendernSchema,
  },
  {
    methode: "get",
    pfad: `${V1}/konto/passkeys`,
    zusammenfassung: "Die eigenen Passkeys mit Name und Tag (nur mit Sitzung)",
    bereich: "Betrieb",
  },
  {
    methode: "post",
    pfad: `${V1}/konto/passkeys/optionen`,
    zusammenfassung:
      "Einen Passkey anlegen: mit dem eigenen Passwort die Angaben für den Browser holen (nur mit Sitzung)",
    bereich: "Betrieb",
    koerper: passwort.passkeySchema,
  },
  {
    methode: "patch",
    pfad: `${V1}/konto/passkeys/:passkeyId`,
    zusammenfassung: "Einen eigenen Passkey umbenennen (nur mit Sitzung)",
    bereich: "Betrieb",
    koerper: passkeys.nameSchema,
  },
  {
    methode: "delete",
    pfad: `${V1}/konto/passkeys/:passkeyId`,
    zusammenfassung: "Einen eigenen Passkey entfernen (nur mit Sitzung)",
    bereich: "Betrieb",
  },
  {
    methode: "get",
    pfad: `${V1}/zugaenge`,
    zusammenfassung: "Die eigenen Zugänge zur API (nur mit Sitzung)",
    bereich: "Zugänge",
  },
  {
    methode: "post",
    pfad: `${V1}/zugaenge`,
    zusammenfassung:
      "Einen Zugang anlegen; das Token steht nur in dieser Antwort (nur mit Sitzung)",
    bereich: "Zugänge",
    koerper: zugaenge.zugangSchema,
  },
  {
    methode: "delete",
    pfad: `${V1}/zugaenge/:zugangId`,
    zusammenfassung: "Einen eigenen Zugang widerrufen (nur mit Sitzung)",
    bereich: "Zugänge",
  },
];
