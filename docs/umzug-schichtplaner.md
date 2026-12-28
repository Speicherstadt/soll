---
title: "Von Papershift, Planday, Crewmeister"
description: >-
  Gestempelte Zeiten, Abwesenheiten und geplante Schichten aus Papershift, Planday oder Crewmeister zu Soll holen.
---

# Von Papershift, Planday oder Crewmeister umziehen

Soll holt die Daten über die API der drei Schichtplaner. Hast du nur eine CSV oder Excel-Datei, nimm
[Excel/CSV](umzug-excel.md#excelcsv-mit-freien-spalten). Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

## Daten holen { #schichtplaner-holen }

| Werkzeug | Du gibst ein | Woher |
| --- | --- | --- |
| Papershift | API-Schlüssel | Einstellungen → API (Zusatz bei Papershift) |
| Planday | App-ID und Token | Einstellungen → Integrationen → API-Zugang, App mit Leserecht auf Mitarbeiter, Schichten, Stempeluhr, Abwesenheiten |
| Crewmeister | E-Mail und Passwort | eigenes Konto mit Leserecht auf die ganze Crew |

Die Adressen sind fest, du gibst keine ein. Der Zugang gilt nur für diesen Abruf und wird **nirgends gespeichert**. Der Zeitraum ist höchstens ein Jahr, bis 92
Tage in die Zukunft (Dienstplan und genehmigter Urlaub). Gestempelte Zeiten nur bis heute.

## Das kommt mit { #schichtplaner-mit }

| Beim Anbieter | In Soll |
| --- | --- |
| Mitarbeiter (Planday auch ehemalige) | Person der Zuordnung |
| Gestempelte Zeit | Arbeitszeit mit Pausen |
| Geplante Schicht (Planday, Crewmeister) | Schicht am gewählten Standort, als Entwurf |
| Abwesenheit | genehmigte Abwesenheit, halbe Tage möglich |

- **Zeit:** Beginn abgerundet, Ende aufgerundet, nie zum Nachteil. Fehlen Papershifts Pausenzeiten, liegt die Pause in
  der Mitte.
- **Schichten** brauchen das Modul Dienstplan und einen Standort, sonst fehlen sie. Du [veröffentlichst](dienstplan.md#veroffentlichen)
  sie selbst. Überschneidende werden abgelehnt. **Aus Papershift kommen keine Schichten.** Entwürfe aus Planday und
  Crewmeister fehlen. Abgeschlossene Monate sperren Schichten nicht.
- **Abwesenheiten:** nur genehmigte; beantragte nennt der Probelauf, abgelehnte fehlen; nach Stunden: „nur ein Teil des
  Tages“. **Krankheit** nur als „krank“, ohne Notizen und Bescheinigung.
- **Abgelehnt mit Zeile:** laufende Zeit, ab 24 Stunden, doppelte oder fehlende Uhrzeit.
- **Wiederholbar:** Ein zweiter Abruf desselben Zeitraums legt nichts an; geänderte Schichten meldet der Probelauf, statt zu überschreiben.
- **Fehler** wie bei [Kimai](umzug-kimai.md#wenn-es-nicht-klappt).

??? note "Annahmen"

    Die Seiten der Anbieter waren nicht erreichbar, gebaut ist nach öffentlichen Projekten. Angenommen: bei Papershift
    Name und Bestätigung einer Abwesenheit, bei Planday die Pausen der Stempeluhr, bei Crewmeister der Entwurfsstatus.
    Die geplante Pause einer Crewmeister-Schicht kommt nicht mit (0 Minuten).
