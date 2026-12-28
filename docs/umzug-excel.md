---
title: "Aus Excel oder CSV zu Soll umziehen"
description: >-
  Arbeitszeiten aus jeder Excel- oder CSV-Tabelle zu Soll übernehmen, mit freien Spalten oder der Vorlage Soll-CSV.
---

# Aus Excel oder CSV zu Soll umziehen

Alles, was als Tabelle vorliegt, kannst du übernehmen. Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

Direkt zu: [Freie Spalten](#excelcsv-mit-freien-spalten) · [Soll-CSV](#soll-csv)

## Tabelle mit freien Spalten { #excelcsv-mit-freien-spalten }

Excel (`.xlsx`, erstes Blatt) oder CSV: Zeile 1 ist die Kopfzeile, jede weitere eine Arbeitszeit.

1. Lade eine Vorlage (`soll-zeiten.xlsx` oder `.csv`) im ersten Schritt, oder nimm deine eigene Tabelle.
2. Lade sie hoch.
3. Wähle unter **Zuordnung** je Angabe die Spalte oder „keine“. Soll schlägt sie nach dem Kopf vor („Mitarbeiter“,
   „Kommen“, „Baustelle“). Datum und Beginn dürfen in einer Spalte stehen.

| Angabe | Nötig | So darf sie aussehen |
| --- | --- | --- |
| Person | ja | Name oder Kennung |
| Datum | ja | `01.09.2026`, `1.9.2026`, `1.9.26`, `2026-09-01` (auch mit Uhrzeit), Excel-Datum oder -Seriennummer |
| Beginn | ja | `7:00`, `07:00`, `7:00:00`, `700`, `0700`, `7`, Excel-Uhrzeit |
| Ende | ja, oder Dauer | wie Beginn; vor dem Beginn = nächster Tag |
| Dauer | statt Ende | `8`, `7,5`, `7.5`, `7:30` |
| Pause | nein | Minuten (`30`), `0:30`, `0,5`; leer für keine |
| Projekt, Tätigkeit | nein | Name (Projekt auch Nummer) |
| Kennung | nein | eindeutige Nummer je Zeile |

Fehlt eine nötige Spalte, nennt Soll sie.

- **Dauer ist die Arbeitszeit ohne Pause.** Ohne Ende rechnet Soll Ende = Beginn + Dauer + Pause.
- **Ende und Dauer:** Stehen beide da, muss Ende − Beginn − Pause zur Dauer passen (`8:01` auf 30 Sekunden, `7,5` auf 3
  Minuten).
- **Ganze Minuten, zugunsten der Person:** Sekunden am Beginn fallen weg, am Ende zählen sie als Minute (kurz vor dem
  Beginn lehnt Soll ab). `7,33` Stunden ergeben 440 Minuten, Pause `0,33` 19 Minuten.
- **Projekt und Tätigkeit** ordnest du einem vorhandenen, nicht archivierten Auftrag und einer Tätigkeit zu (ohne Tätigkeit: „ohne
  Tätigkeit“ wählen). Daraus werden Buchungen der [Projektzeit](projektzeit.md), vor und nach der Pause.
- **Keine Buchung**, wenn die Projektzeit aus ist oder die Person in dieser Zeit schon eine Buchung hat; die Zeit wird trotzdem übernommen. Ein
  zweiter Lauf legt Buchungen nicht nach.
- **Ohne Kennung** erkennt Soll dieselbe Zeit (Person, Tag, Beginn, Ende, Pause) auch in umsortierten Dateien wieder;
  eine doppelte Zeile nennt es. Eine geänderte Zeit ist neu und wird als Überschneidung abgelehnt.

!!! note "Sicher gelesen"

    Soll führt keine Makros oder Formeln aus (gezählt wird der gespeicherte Wert). Verschlüsselte, verweisende oder
    über 50 MB entpackte Mappen sind „nicht lesbar“. Höchstens 5 MB, 20.000 Zeilen, 200 Spalten.

## Soll-CSV

Die Spalte **Typ** sagt, was eine Zeile ist. So bringst du auch Abwesenheiten, Kunden und Aufträge mit. Die Vorlage lädst
du im ersten Schritt.

| Spalte | Bedeutung |
| --- | --- |
| Typ | `zeit`, `abwesenheit`, `kunde`, `projekt`, `saldo` (auch englisch) |
| Kennung | Kennung im alten Tool, je Typ eindeutig |
| Person | Name oder Kennung |
| Datum | Tag, erster Tag oder Stichtag (`2026-09-01` oder `01.09.2026`) |
| Beginn, Ende | Uhrzeit `7:00` |
| Pause | Minuten oder `0:30`, leer für keine |
| Bis | letzter Tag der Abwesenheit, leer für einen Tag |
| Art | Art wie im alten Tool |
| Kunde | Kennung des Kunden eines Auftrags |
| Name, Nummer | Kunde oder Auftrag |
| Überstunden | zum Stichtag, `-12:30` oder `7,5` |
| Resturlaub | offene Tage, `8` oder `8,5` |

```text
Typ;Kennung;Person;Datum;Beginn;Ende;Pause;Bis;Art;Kunde;Name;Nummer
zeit;z-1;Sandra Kühn;01.09.2026;7:00;15:30;30;;;;;
abwesenheit;a-1;Sandra Kühn;07.09.2026;;;;11.09.2026;Urlaub;;;
kunde;k-1;;;;;;;;;Elbhof Immobilien;K-1001
projekt;p-1;;;;;;;;k-1;Bad Elbhof;A-17
```

Trennzeichen (Strichpunkt, Komma, Tabulator) und deutsche oder englische Kopfzeilen erkennt Soll; UTF-8 und
Windows-1252 gehen.
