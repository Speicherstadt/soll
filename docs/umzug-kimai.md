---
title: "Von Kimai zu Soll umziehen"
description: >-
  Personen, Kunden, Projekte, Tätigkeiten und Zeitbuchungen aus Kimai über die API holen, mit Buchungen der Projektzeit.
---

# Von Kimai zu Soll umziehen

Soll holt die Daten selbst über die API von [Kimai](https://www.kimai.org/). Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

## Daten holen { #kimai-holen }

1. Lege in Kimai unter Profil → *API-Zugang* ein API-Token an. Es muss **alle Personen und Zeiten** sehen dürfen (etwa
   das eines Administrators), sonst sagt Soll das.
2. Gib in Soll im Schritt **Datei** Adresse, Token und Zeitraum ein (höchstens ein Jahr, nicht in der Zukunft).
3. Rufe ab, dann Vorschau, Probelauf, Übernehmen.

- **Ältere Kimai ohne Token:** Feld *Benutzername* mit API-Passwort (Kimai 2.73 lehnt das ab).
- **Nur sichere Adressen:** `https`, ohne Benutzer und Passwort, öffentlich. Weiterleitungen folgt Soll nicht, Antworten
  höchstens 10 MB und 30 Sekunden.
- **Kimai im eigenen Netz?** Der Betreiber gibt die Adresse frei, mit `SOLL_IMPORT_ALLOWED_ORIGINS`
   (etwa `=https://kimai.intern`, mehrere mit Komma;
  [Installation](installation.md#abrufziele)).

## Das kommt mit { #kimai-mit }

| In Kimai | In Soll |
| --- | --- |
| Benutzer | Person der Zuordnung (Alias oder Benutzername) |
| Kunde, Projekt | Kunde und Auftrag mit Nummer |
| Tätigkeit | neu (nicht abrechenbar), vorhandene oder keine |
| Zeitbuchung | Arbeitszeit (Pause in der Mitte) plus Buchungen der Projektzeit |

- **Gezählt** werden die gebuchten Zeitpunkte, nie zum Nachteil der Person.
- **Abgelehnt:** laufende Buchungen, ab 24 Stunden, doppelte Oktoberstunde. Ohne Zeit auch keine Buchung; Ausnahme:
  Bei Externen kommt die Buchung, nicht die Zeit.
- **Nicht übernommen:** Sätze, Beträge und Beschreibungen. Sätze legst du in der [Projektzeit](projektzeit.md#stundensatze)
  an.
- **Salden** nicht: Kimais API führt kein Konto, nimm [Salden zum Stichtag](umzug-salden.md).
- **Wiederholbar:** Ein zweiter Abruf desselben Zeitraums legt nichts an.

## Wenn es nicht klappt

Soll nennt den Grund: Adresse nicht erlaubt, Token nicht sendbar oder abgelehnt, Rechte fehlen, zu viele Anfragen, nicht
erreichbar, keine Kimai-Antwort oder mehr als 20.000 Datensätze (kürzeren Zeitraum wählen). Ein mitkopierter
Zeilenumbruch am Token wird entfernt. Soll wiederholt nicht von selbst.
