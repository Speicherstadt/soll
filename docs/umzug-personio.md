---
title: "Von Personio zu Soll umziehen"
description: >-
  Mitarbeiter, Anwesenheiten und Abwesenheiten aus Personio über die API v2 holen, mit Zugang nur für diesen Abruf.
---

# Von Personio zu Soll umziehen

Soll holt Mitarbeiter, Abwesenheitsarten, Anwesenheiten und Abwesenheiten über die API v2 von
[Personio](https://www.personio.de/). Die alte API v1 für Anwesenheiten schaltet Personio am 31.01.2027 ab. Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

## Daten holen { #personio-holen }

1. Lege in Personio unter *Marketplace → Verbundene Integrationen* eine eigene Integration an, die Personen,
   Anwesenheiten und Abwesenheiten lesen darf.
2. Gib in Soll im Schritt **Datei** Client-ID, Client-Secret und Zeitraum ein (höchstens ein Jahr, nicht in der Zukunft).
3. Rufe ab. Soll widerruft sein Zugriffstoken am Ende.

Client-ID, Secret und Token werden **nicht gespeichert**. Die Adresse ist fest (`api.personio.de`).

## Das kommt mit { #personio-mit }

| In Personio | In Soll |
| --- | --- |
| Person | Person der Zuordnung (ohne E-Mail, Geschlecht, Bild, Zusatzfelder) |
| Anwesenheit (`WORK`, `BREAK`) | Arbeitszeit mit Pausen |
| Abwesenheit | genehmigte Abwesenheit, halbe Tage möglich |
| Abwesenheitsart | Art mit Personios Namen |

- **Zeit:** Arbeit wird nach außen, Pause nach innen gerundet, in Europe/Berlin. Übernommen wird Arbeit, die im Zeitraum
  beginnt, mit Pausen einer Nachtschicht.
- **Nur bestätigte** Anwesenheiten und genehmigte Abwesenheiten (oder ohne Freigabe in Personio). Abgelehnte kommen
  nicht.
- **Mit Zeile genannt, nicht übernommen:** offene oder unentschiedene Einträge, Abwesenheit ohne Ende oder nach Stunden
  (in Soll eintragen), Uhrzeiten, die es zweimal oder nicht gibt, ab 24 Stunden.
- **Krankheit:** nur die Art, kein Kommentar (Art. 9 DSGVO).

!!! warning "Keine Salden"

    Resturlaub und Überstunden hat Personios API nicht. Bring sie als [Salden zum Stichtag](umzug-salden.md) mit.
    Berichte aus Personio (CSV, Excel) liest [Excel/CSV](umzug-excel.md#excelcsv-mit-freien-spalten).

## Gut zu wissen

Ein zweiter Abruf desselben Zeitraums legt nichts an, abgeschlossene Monate nehmen nichts an. Fehler nennt Soll mit Grund (Zugang,
Rechte der Integration, zu viele Anfragen, nicht erreichbar, mehr als 20.000 Datensätze) und wiederholt nicht von
selbst.
