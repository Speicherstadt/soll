---
title: "Umzug aus anderen Tools zu Soll"
description: >-
  Zeiten, Urlaub, Schichten, Salden und Aufträge aus deinem alten Werkzeug zu Soll holen, erst im Probelauf, dann übernehmen.
---

# Umzug aus anderen Tools

Du musst nichts abtippen. Der **Inhaber** öffnet **Einstellungen › Aus anderem Tool übernehmen** (`/umzug`). Jeder
Import läuft gleich ab.

## So läuft jeder Import

1. **Werkzeug** wählen; Soll sagt, wie du dort exportierst.
2. **Datei** hochladen (höchstens 5 MB, 20.000 Datensätze, 200 Spalten) oder über die API des Werkzeugs abrufen. Soll
   nennt jede unlesbare Zeile mit Grund.
3. **Zuordnen:** Spalten, Personen, Abwesenheitsarten, Kunden und Aufträge (neu, vorhandene oder keine) und den letzten
   Monat, den das alte Tool abgeschlossen hatte. Soll schlägt vor, du entscheidest.
4. **Vorschau:** Befunde der Prüfregeln je Person, mit Norm.
5. **Probelauf**, der zeigt, was neu, schon da, ausgelassen oder abgelehnt wäre, und nichts schreibt. Dann
   **Übernehmen**.

!!! warning "Vorher die Personen einladen"

    Der Import legt keine Personen an. Lade sie zuerst [ein](einrichtung.md#5-einladungen) und ordne sie im Import zu.

Darunter stehen frühere Importe mit Werkzeug, Datei, Zeit, wer und wie viel neu war; die Originaldatei kannst du dort
wieder laden.

## Dein Werkzeug

<div class="grid cards" markdown>

- :material-clock-outline:{ .lg .middle } **[Clockodo](umzug-clockodo.md)**

    Über die API oder als Datei.

- :material-clock-outline:{ .lg .middle } **[Kimai](umzug-kimai.md)**

    Über die API, mit Projektzeit.

- :material-account-group-outline:{ .lg .middle } **[Personio](umzug-personio.md)**

    Anwesenheiten und Abwesenheiten.

- :material-briefcase-outline:{ .lg .middle } **[MOCO](umzug-moco.md)**

    Arbeitszeiten und Abwesenheiten.

- :material-clock-outline:{ .lg .middle } **[Toggl und Clockify](umzug-toggl-clockify.md)**

    Kunden, Projekte, Zeiten.

- :material-calendar-month-outline:{ .lg .middle } **[Schichtplaner](umzug-schichtplaner.md)**

    Papershift, Planday, Crewmeister.

</div>

## Ohne eigenes Werkzeug

<div class="grid cards" markdown>

- :material-file-certificate-outline:{ .lg .middle } **[Excel und Soll-CSV](umzug-excel.md)**

    Jede Tabelle, mit Vorlagen.

- :material-scale-balance:{ .lg .middle } **[Salden zum Stichtag](umzug-salden.md)**

    Überstunden und Resturlaub mitbringen.

- :material-account-group-outline:{ .lg .middle } **[Personen einladen](einrichtung.md#4-mitarbeiter)**

    Der erste Schritt vor dem Import.

</div>

## Was übernommen wird

| Aus dem alten Tool | In Soll |
| --- | --- |
| Zeit (Tag, Beginn, Ende, Pause) | Stempelungen; Pause in der Mitte |
| Abwesenheit | **genehmigte** Abwesenheit |
| Saldo | Startsaldo und Resturlaub ([Salden](umzug-salden.md)) |
| Kunde, Auftrag, Tätigkeit | Projektzeit (Tätigkeit erst nicht abrechenbar) |
| Projekt und Tätigkeit einer Zeit | Buchungen auf vorhandenen Auftrag und Tätigkeit |
| Geplante Schicht | Entwurf im Dienstplan |

- **Nacht:** Ein Ende vor dem Beginn liegt am nächsten Tag, der Arbeitstag ist der Tag des Beginns.
- **Nicht übernehmen:** Personen und Arten ohne Gegenstück zählen als „ausgelassen“.
- **Externe** stempeln nicht: Nur Buchungen (bei Kimai, Toggl, Clockify) kommen mit, Arbeitszeiten und Abwesenheiten
  lehnt Soll mit Zeile ab.
- **Module:** Zeiten und Abwesenheiten brauchen Arbeitszeit, Kunden und Aufträge die Projektzeit, sonst „Modul ist
  ausgeschaltet“.

## Wiederholbar

Ein zweiter Import legt nichts doppelt an, auch wenn eine Stempelung inzwischen geändert oder entfernt wurde. Ein
geänderter Datensatz im alten Tool **überschreibt nichts**: Soll meldet ihn und schließt für ihn keinen Monat. Du
korrigierst in Soll mit Grund.

Abgelehnt wird mit Zeile und Grund:

- Zeiten, die sich überschneiden, in der Zukunft liegen oder deren Uhrzeit es wegen der Zeitumstellung nicht gibt (die
  doppelte Oktoberstunde gilt als die erste),
- Abwesenheiten, die sich überschneiden (Krankheit im Urlaub geht, § 9 BUrlG),
- alles, was einen abgeschlossenen Monat ändern würde,
- Aufträge, deren Kunde nicht übernommen wird,
- Datensätze, die früher für eine andere Person übernommen wurden.

## Ehrlich geprüft

Übernommene Zeiten werden geprüft wie eigene. Die Vorschau zeigt Befunde, ändert aber nichts. Weniger als 9 Stunden
Abstand macht sie zu einer Schicht ([Arbeitstag](arbeitstag.md)).

## Abgeschlossen bleibt abgeschlossen

- **In Soll abgeschlossen:** nimmt nichts an („Monat ist in Soll abgeschlossen“). Korrektur per
  [Gegeneintrag](monatsabschluss.md#korrektur-als-gegeneintrag). Eine Nachtschicht kommt ganz oder gar nicht.
- **Im alten Tool abgeschlossen:** Trage in der Zuordnung den letzten Monat ein (höchstens den Vormonat). Soll schließt
  für jede Person diese Monate ab, in die Übernommenes fällt, mit Grund „übernommen aus Soll-CSV (Import …)“ auf dem
  Stundenzettel, ohne Bestätigung, mit Prüfwert.
- **Ging ein Abschluss nicht** (etwa offene Schicht), sagt Soll es; ein zweiter Lauf versucht es erneut.

## Wer darf was

Nur der **Inhaber**. Personen, Kunden und Aufträge eines anderen Betriebs lehnt Soll ab. Ein **API-Zugang** zu einem
anderen Tool wird **nicht gespeichert** (nicht in Datenbank, Log, Antwort oder Datei).

## Nachvollziehbar

- **Originaldatei** unverändert unter `dateien/` im Datenverzeichnis; Änderungen fallen beim Herunterladen auf.
- **Jeder Import** wird festgehalten, jeder Datensatz trägt Import, Werkzeug und alte Kennung. Die Liste zeigt
  „übernommen aus Soll-CSV“, die Auskunft nach Art. 15 DSGVO nennt sie.
- **Audit-Kette** und [Prüfexport](pruefexport.md): „erfasst“ ist der Zeitpunkt der Übernahme; wann im alten Tool
  erfasst wurde, steht in der Originaldatei.

!!! warning "Originaldateien extra sichern"

    `soll backup` sichert die Datenbank, nicht die Originaldateien. Sichere das Datenverzeichnis
    ([Installation](installation.md#sicherung)).
