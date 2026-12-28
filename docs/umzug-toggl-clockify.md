---
title: "Von Toggl und Clockify zu Soll"
description: >-
  Kunden, Projekte, Aufgaben und Zeiten aus Toggl Track oder Clockify als Projektzeit übernehmen, per CSV oder API.
---

# Von Toggl oder Clockify zu Soll umziehen

Für den Solo-Betrieb holt Soll Kunden, Projekte, Aufgaben (als Tätigkeiten) und Zeiten. Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

!!! warning "Zeiten werden Projektzeit, keine Arbeitszeit"

    Willst du Kommen und Gehen übernehmen, nimm [Excel/CSV](umzug-excel.md#excelcsv-mit-freien-spalten).

## Daten holen { #toggl-holen }

=== "CSV-Export"

    1. Stelle im Profil das Datumsformat `JJJJ-MM-TT` oder `TT.MM.JJJJ` ein (Daten mit `/` lehnt Soll ab).
    2. Exportiere unter *Reports → Detailed* als CSV.
    3. In Soll hochladen. Uhrzeiten werden in Europe/Berlin gelesen (24 oder 12 Stunden).

=== "API-Abruf"

    Die API bringt nur deine eigenen Zeiten (die der Person, der der Schlüssel gehört). Für das Team nimm den CSV-Export.

    - **Toggl:** API-Token aus dem Profil. Die API liefert nur die letzten **89 Tage**, Älteres per CSV.
    - **Clockify:** API-Schlüssel und Region (Global `api.clockify.me`, EU `euc1`, USA `use2`, UK `euw2`, AU `apse2`).
      Der Free-Plan erlaubt 30 Anfragen je Stunde; reicht es nicht, wähle weniger Zeitraum oder CSV.

CSV für Älteres und API für Neues geht: Beide erkennen dieselbe Zeit wieder.

## Das kommt mit { #toggl-mit }

- **Projekt ohne Kunden:** Soll braucht einen Kunden und legt es nicht neu an. Ordne es einem Auftrag zu oder lass es
  aus.
- **Buchung ohne Projekt** wird intern.
- **Gleiche Namen:** CSV unterscheidet Personen nur nach dem Namen, gleiche Namen sind eine Person.
- **Ohne Aufgabe:** Wähle in der Zuordnung eine Tätigkeit, sonst wird der Eintrag ausgelassen.
- **Abgelehnt mit Zeile:** laufende, unter einer Minute oder ab 24 Stunden, Zeitumstellung, Überschneidungen. Clockify
  nur Typ `REGULAR`.

??? note "Annahmen"

    Nicht belegt und angenommen: Der CSV-Export steht in der Profilzeitzone (Europe/Berlin), und aufeinanderfolgende
    Einträge schließen nach dem Runden auf ganze Minuten lückenlos an. Gebaut nach den OpenAPI-Dokumenten von Toggl (API
    v9) und Clockify sowie den Spaltenbeschreibungen der Detailberichte.
