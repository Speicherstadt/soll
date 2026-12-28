---
title: "Von Clockodo zu Soll umziehen"
description: >-
  Zeiten, Abwesenheiten, Kunden, Projekte und Leistungen aus Clockodo holen, über die API oder als CSV-Datensicherung.
---

# Von Clockodo zu Soll umziehen

Zwei Wege, beide mit denselben Kennungen: Was über den einen kam, erkennt der andere wieder. Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

## Daten holen { #clockodo-holen }

=== "Über die API"

    1. In Clockodo E-Mail und API-Schlüssel holen (*Mein Bereich*, laut SDK `my.clockodo.com/en/users/editself`).
    2. In Soll beide eingeben und einen Zeitraum wählen: höchstens ein Jahr, nicht in der Zukunft.
    3. Abrufen, dann Vorschau, Probelauf, Übernehmen.

=== "Als Datei"

    1. In Clockodo die CSV-Datensicherung der Einträge erstellen (Kopfzeile wie `Id`, `Co-worker Id`, `Begin (UTC)`).
    2. In Soll hochladen.

    Kunden, Projekte und Leistungen kommen aus den Spalten. **Abwesenheiten stehen nicht** in dieser Datei.

Die abgerufene Datei (`clockodo-<von>-<bis>.jsonl`) enthält nur, was Soll liest: keine Notizen (sie können eine
Diagnose enthalten), keine Krankmeldung, E-Mail, Stundensätze oder Umsatz. Lehnt Clockodo ab, sagt Soll warum (Zugang,
zu viele Anfragen, nicht erreichbar, unlesbar, mehr als 20.000 Datensätze). Soll versucht es nicht von selbst.

## Das kommt mit { #clockodo-mit }

| Aus Clockodo | In Soll |
| --- | --- |
| Mitarbeiter | Personen der Zuordnung (gleiche Namen mit Kennung) |
| Zeiteinträge | Einträge, die sich berühren oder überschneiden, werden ein Block; die Lücke bleibt Pause. Beginn abgerundet, Ende aufgerundet |
| Abwesenheiten | nur genehmigte, ganze Tage |
| Kunden, Projekte, Leistungen | Kunden, Aufträge, Tätigkeiten |
| Pauschalen | nicht gelesen |

Die Arten heißen wie in Clockodos API („Regular holiday“, „Sick day“); Soll schlägt Urlaub, Sonderurlaub,
Überstundenabbau, Krankheit und Kind krank vor.

!!! warning "Abgelehnt mit Zeile"

    - laufende Einträge und von Hand korrigierte Dauern (ohne Zeitpunkte),
    - Blöcke ab 24 Stunden, Uhrzeiten in der zweiten Stunde von 2 bis 3 Uhr im Oktober,
    - nicht genehmigte Abwesenheiten,
    - halbe Tage und Überstundenabbau nach Stunden (als ganzer Tag teurer für die Person).

    Korrigierte Dauern trägst du in Soll mit Beginn und Ende nach, halbe Tage und Überstundenabbau nach Stunden als
    Abwesenheit.

Projekt und Leistung je Eintrag bucht Soll **nicht** als Projektzeit, nur die Arbeitszeit. Salden kommen nicht mit,
nimm dafür [Salden zum Stichtag](umzug-salden.md).
