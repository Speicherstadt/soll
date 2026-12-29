---
title: "DATEV-Lohnexport"
description: >-
  Bewegungsdaten eines abgeschlossenen Monats für DATEV LODAS oder Lohn und Gehalt: Stunden, Feiertage,
  Zuschläge und deine Lohnarten.
---

# DATEV-Lohnexport

Soll rechnet keinen Lohn. Für jeden abgeschlossenen Monat gibt es eine Datei für das Lohnprogramm, damit niemand Stunden
und Zuschläge abtippt. Unterstützt werden **DATEV LODAS** und **Lohn und Gehalt**.

Direkt zu: [Einrichten](#einrichten) · [Herunterladen](#herunterladen) · [Was in der Datei steht](#was-in-der-datei-steht) · [Besondere Fälle](#besondere-falle)

!!! warning "Vor dem ersten Import: mit dem Lohnbüro klären"

    - **Abwesenheiten bei Monatslohn** stehen mit Stunden in der Datei. Die Lohnart muss so angelegt sein, dass sie bei
      Monatslohn **nichts zusätzlich** zahlt.
    - Ein Testimport bei einer Steuerberatung steht noch aus. Der Export ist gegen öffentliche Quellen gebaut, nicht
      gegen das DATEV-Handbuch.

## Einrichten

Unter **Einstellungen → DATEV-Lohnexport** (Inhaber und Lohnbüro):

| Angabe | Form |
| --- | --- |
| Beraternummer | 4 bis 7 Ziffern (nur LODAS) |
| Mandantennummer | 1 bis 5 Ziffern (nur LODAS) |
| Personalnummer je Person | 1 bis 5 Ziffern, nur einmal im Betrieb (`7` und `07` sind gleich) |
| Lohnart je Posten | bis 4 Ziffern, mit dem Lohnbüro festlegen |

- **Lohnarten** schlägt Soll nicht vor. Für Zuschläge legt das Lohnbüro je eine steuerfreie und steuerpflichtige an.
- **Personalnummer** bekommt jede Person, die im Betrieb arbeitet, auch wer mit abgeschlossenem Monat oder Auszahlung
  ging.
- **Änderungen** an der Zuordnung stehen in der [Audit-Kette](audit-kette.md).

## Herunterladen

1. Der Inhaber schließt den [Monat](monatsabschluss.md) aller Personen ab.
2. Öffne **Auswertungen → DATEV-Lohnexport**, wähle Monat und Lohnprogramm.
3. Klicke **Datei herunterladen** und lies die Hinweise, die Soll dabei nennt.

Fehlt etwas, nennt Soll alles auf einmal statt etwas anzunehmen:

- ein nicht abgeschlossener Monat einer Person mit Arbeitszeitmodell (auch einer ausgeschiedenen; Inhaber schließen ihn
  mit Grund ab),
- Berater- oder Mandantennummer, Personalnummer oder Lohnart,
- Arbeitszeitmodell an einem Arbeitstag, Lohn bei Zuschlägen, Feiertage am Standort oder eine Regelversion für Zuschläge,
- Stunden, die durch Gegeneinträge unter null fielen.

| Programm | Datei |
| --- | --- |
| LODAS | `DATEV_LODAS_JJJJ-MM.txt` |
| Lohn und Gehalt | `DATEV_LuG_JJJJ-MM.txt` (Spaltendatei für den ASCII-Import-Assistenten) |

Beides ist Text in Windows-1252 mit Strichpunkt und Komma als Dezimalzeichen.

- **LODAS:** unter Datenübernahme → ASCII-Daten importieren, mit Prüflauf.
- **Lohn und Gehalt:** Das Lohnbüro legt die Satzbeschreibung einmal an: Trennzeichen Strichpunkt, Satztrenner
  Zeilenende, Zahlenkomma, die [elf Felder](#elf-felder).

**Elf Felder**{ #elf-felder } je Zeile, ohne Kopf, in dieser Reihenfolge: Personalnummer, Kalendertag, Ausfallschlüssel,
Lohnartennummer, Stundenanzahl, Tagesanzahl, Wert, abweichender Faktor, abweichende Lohnveränderung,
Kostenstellennummer, Kostenträger.

## Was in der Datei steht

Je Person und Monat ein Posten je Art; Posten mit null fallen weg.

| Posten | Einheit | Inhalt |
| --- | --- | --- |
| Stunden (Stundenlohn, Minijob „je Stunde“) | Stunden | gearbeitete Zeit plus Gegeneinträge |
| Feiertagsstunden | Stunden | bei Stundenlohn das [ausgefallene Soll](#feiertagsstunden) |
| Urlaub, Krank, Kind krank, Sonderurlaub | Stunden | Gutschrift, auch bei Monatslohn (Krank und Kind krank ohne die an dem Tag gearbeitete Zeit) |
| Ausgezahlte Überstunden | Stunden | nur ohne Stundenlohn |
| Nacht-, Sonntags-, Feiertagszuschlag, steuerfrei und -pflichtig | Euro | [§ 3b EStG](zuschlaege.md), Feiertag auch 24.12. und 31.12. ab 14 Uhr und 150 % |

- **Kein Monatslohn:** Gehalt pflegt das Lohnbüro im Lohnprogramm. Bei Monatslohn stehen nur Zuschläge, Abwesenheiten
  und Überstunden darin.
- **Zuschläge als Betrag:** Soll rechnet sie auf den Cent aus Grundlohn und den Sätzen im
  [Arbeitszeitmodell](einrichtung.md), in Prozent des Stundenlohns. Ohne Satz kein Zuschlag.
- **Zeiten:** Nacht 20 bis 6 Uhr, 0 bis 4 Uhr ohne eigenen Satz wie Nacht; 25./26.12. und 1.5. wie Feiertag.
- **Im Lohnprogramm:** Es übernimmt die Beträge mit den Lohnarten des Betriebs, statt sie aus Stunden noch einmal zu
  rechnen.
- **Zwei Stellen:** Die Summe eines Postens wird auf Hundertstel **auf**gerundet (487 Minuten → 8,12).

**Feiertagsstunden**{ #feiertagsstunden }: die Zeit, die wegen eines Feiertags ausfällt (§ 2 Abs. 1 EntgFG). Keine nach
dem letzten Tag der Person und an Tagen mit [Soll aus dem Plan](dienstplan.md#soll-aus-dem-plan).

## Nur abgeschlossene Monate

Die Datei kommt aus dem Inhalt des Abschlusses. Ein Gegeneintrag zählt im Monat seiner Buchung. Ein zweiter Export ist
gleich, solange keine Auszahlung nachgetragen oder zurückgenommen wird; ändern sich letzter Tag, Standort oder Feiertage, können sich
Feiertagsstunden und Abwesenheiten noch ändern.

## Besondere Fälle { #besondere-falle }

!!! warning "Wer ohne Arbeitszeitmodell fehlt"

    Personen ohne Modell, die gestempelt, Urlaub oder Krankheit hatten, stehen **nicht** in der Datei und halten sie nicht
    auf. Soll nennt sie beim Herunterladen.

    - **Monat offen:** Der Inhaber kann das Modell über die [API](api.md) rückwirkend nachtragen.
    - **Abgeschlossen:** Kein Modell mehr; kläre den Lohn mit dem Lohnbüro.
    - Schließt er den Monat von jemandem ab, der gestempelt hat, ohne Modell ist und noch im Betrieb, gibt es keine Datei.
    - Für wen, der früher ganz entfernt wurde und im Monat gestempelt hat oder abwesend war, wartet die Datei immer auf den
      Abschluss des Monats.

- **Mittags krank:** In der Datei steht nur das Ausgefallene: 4 Stunden gearbeitet, 4 krank (§ 3 Abs. 1, § 4 Abs. 1
  EntgFG).
- **Kranktag später korrigiert:** Die alte Datei ändert sich nicht. Bei Stundenlohn kläre den Ausgleich mit dem
  Lohnbüro; Soll nennt Person und Tage.
- **Unklare Stunden:** Passen die Tagesstunden nicht zur Abschlusssumme oder fehlt das Modell, fehlen sie in der Datei.
  Soll nennt Person und Tage. Kläre sie mit dem Lohnbüro.
  Wurde der Monat ohne Summen abgeschlossen, gilt das auch für Tage nach dem letzten Tag der Person.
- **Auszahlung bei Stundenlohn** lässt Soll weg und nennt die Personen beim Herunterladen. Die Stunden sind schon
  bezahlt, auch wenn die Person früher Stundenlohn hatte.
- **Stunden aus der Zeit vor Soll** (Überstunden zu Beginn) klärst du mit dem Lohnbüro.
- **Auszahlung nachträglich:** gehört zum eingetragenen Monat. Ist die Datei schon beim Lohnbüro, trägt der Inhaber sie
  besser für den nächsten Monat ein; eine Korrektur des Kontos ändert die Datei nicht.
- **Auszahlung vertippt:** dieselben Stunden mit Minus für denselben Monat (höchstens was dort ausgezahlt wurde). Hat
  das Lohnbüro die Datei schon, gib ihm die neue oder sag ihm Bescheid.
- **Überstundenabbau** ist kein Posten.
- **Modellwechsel im Monat:** Jeder Tag zählt nach seinem Modell, auch für Zuschlagssätze.

Schnittstelle, Dateiaufbau und Quellen: [Interna zum DATEV-Export](entwicklung.md#interna).
