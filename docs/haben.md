---
title: "Projektzeit an Haben übergeben"
description: >-
  Abgerechnete Projektzeit aus Soll an die Buchhaltung Haben übergeben: Token anlegen, Kunden verbinden,
  übergeben und Fehler beheben.
---

# Übergabe an Haben

[Haben](https://haben.app/) ist die Buchhaltung, die aus deinen Stunden eine Rechnung macht. Unter **Projekte → Haben**
übergeben Inhaber und Planer die abgerechnete Projektzeit. Sie erscheint in Haben unter **Zeiteinträge**. Die Übergabe
gehört zum Modul [Projektzeit](projektzeit.md). 

## Verbindung einrichten { #einrichten-und-ubergeben }

1. In Haben: Öffne **Einstellungen → KI-Assistenten und API** und lege ein Token an, mit den Rechten **Kontakte lesen**
   und **Leistungen anlegen**.
2. In Soll (nur Inhaber): Trage die Adresse von Haben (etwa `https://haben.example.de`) und das Token ein.
3. Verbinde die Kontakte aus Haben mit Kunden in Soll, oder übernimm sie als neue Kunden.

- **Token:** wird verschlüsselt gespeichert und nie wieder angezeigt. Bei einer neuen Adresse gibt der Inhaber es neu ein, damit
  es nie an einen fremden Server geht.
- **Adresse:** Soll ruft nur öffentliche Adressen mit `https` auf. Läuft Haben im eigenen Netz oder mit `http`, gibt der
  Betreiber der Instanz die Adresse frei ([Installation](installation.md#abrufziele)).
- **Kunden:** Archivierte Kontakte fehlen. Ein Kontakt gehört zu höchstens einem Kunden. Nur Buchungen verbundener
  Kunden gehen an Haben.

## Zeiten übergeben

1. Wähle Auftrag und Tage.
2. Prüfe die Liste der beendeten Buchungen mit ihrem Stand.
3. Klicke auf Übergeben. Soll schickt alle, die noch fehlen, höchstens 100 auf einmal.

Die Buchungen werden dabei **abgerechnet und gesperrt**, noch bevor Haben sie bestätigt.

| Stand | Bedeutung |
| --- | --- |
| offen | noch änderbar |
| wartet auf Haben | gesperrt, Haben hat sie noch nicht bestätigt; der Grund steht daneben |
| in Haben | angekommen |
| abgerechnet ohne Haben | von Hand abgerechnet, bevor es Haben gab; wird nicht noch einmal berechnet |

## Was ankommt { #was-ubergeben-wird }

Jede Buchung wird eine Leistung in Haben:

- **Kunde, Tag und Minuten** der Buchung.
- **Text:** Tätigkeit und Notiz. Steht die Buchung in einem unterschriebenen Nachweis, auch dessen Nummer. Kein Name der Person.
- **Satz:** der, mit dem die Buchung abgerechnet wurde. Ohne Satz nimmt Haben den Satz des Kunden.
- **Nicht abrechenbar:** Haben führt die Zeit, berechnet sie aber nie.
- **Projekt:** Nummer und Name des Auftrags.

## Fehler beheben

1. Lies den Grund bei „wartet auf Haben“.
2. Behebe ihn, etwa indem du den Kunden mit dem richtigen Kontakt verbindest.
3. Übergib noch einmal.

- **Nichts doppelt:** Du kannst gefahrlos wiederholen. Haben erkennt jede Buchung wieder, und was schon bestätigt ist,
  schickt Soll nicht noch einmal.
- **Haben nicht erreichbar**, Token abgelaufen, widerrufen oder ohne die beiden Rechte, zu viele Aufrufe oder ein Fehler
  in Haben selbst: Soll hört auf zu senden. Der Rest geht beim nächsten Mal.
- **Eine Leistung abgelehnt** (etwa Kontakt archiviert): Die Meldung steht an der Buchung, die anderen gehen weiter.
- **Stoppuhr vergessen:** Eine Buchung über 24 Stunden wird nicht übergeben. Korrigiere sie zuerst.
- **Du verlierst währenddessen deine Rolle**, wirst abgemeldet oder das Modul wird ausgeschaltet: Soll vermerkt, was
  schon angekommen ist, und sendet nichts weiter.
- **Später geändert:** Die Wiederholung schickt die Leistung wie beim Abrechnen. Nur der verbundene Kontakt und eine
  inzwischen unterschriebene Nachweisnummer zählen neu.

## Korrigieren und Nachweis anhängen { #korrekturen-und-stundennachweis }

- **Korrektur:** Übergebene Buchungen bleiben gesperrt. Lege eine neue Buchung an oder ändere den Eintrag in Haben,
  solange er auf keiner Rechnung steht.
- **Abgeschlossene Monate** ändern sich dabei nie.
- **PDF anhängen:** Haben nimmt per Schnittstelle keine Anlagen an. Lade den Nachweis unter **Projekte → Nachweise**
  herunter und hänge ihn in Haben an die Rechnung.
