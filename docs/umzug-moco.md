---
title: "Von MOCO zu Soll umziehen"
description: >-
  Personen, Arbeitszeiten und Abwesenheiten aus MOCO über die API holen, mit einem Account-API-Schlüssel mit Leserecht.
---

# Von MOCO zu Soll umziehen

Soll holt Personen (auch archivierte), Arbeitszeiten und Abwesenheiten über die API v1 von
[MOCO](https://www.mocoapp.com/). Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

## Daten holen { #moco-holen }

1. Lege in MOCO unter *Einstellungen → Erweiterungen → API & Webhooks* einen **Account-API-Schlüssel** mit Leserecht an.
2. Gib in Soll im Schritt **Datei** die Adresse (`firma.mocoapp.com` oder `firma`), Schlüssel und Zeitraum ein
   (höchstens ein Jahr, nicht in der Zukunft).
3. Rufe ab.

- **Sicher:** Nur `https://<firma>.mocoapp.com/api/v1`. Der Schlüssel wird nicht gespeichert; die Datei enthält weder
  E-Mail, Adresse, Bankverbindung noch Kommentare.
- **Dauer:** höchstens eine Anfrage je Sekunde; ein Jahr mit vielen Personen dauert einige Minuten (höchstens zehn).
- **Arbeitszeiten anderer fehlen?** Nimm einen Account-API-Schlüssel, keinen persönlichen aus dem Profil.

## Das kommt mit { #moco-mit }

| In MOCO | In Soll |
| --- | --- |
| Benutzer | Person der Zuordnung |
| Arbeitszeit | Arbeitszeit in Europe/Berlin, Lücken sind Pausen |
| Absenz | genehmigte Abwesenheit, halbe Tage möglich |
| Feiertag | nicht, Soll rechnet [Feiertage](feiertage.md) selbst |

- **Nicht übernommen:** Zeiten auf Projekte (nur Stunden je Tag), Kunden, Projekte, Leistungen, Urlaubsanspruch und
  Überstunden. Salden bringst du als [Salden zum Stichtag](umzug-salden.md) mit.
- **Abgelehnt mit Zeile:** laufende Zeit, Ende nicht nach Beginn, Uhrzeit doppelt oder fehlend (Zeitumstellung), ab 24
  Stunden.
- **Krankheit:** nur die Art (Art. 9 DSGVO).

??? note "Annahmen zu MOCO"

    Ohne Beleg angenommen: MOCO schreibt Uhrzeiten ohne Zeitzone, Soll liest Europe/Berlin; eine eingetragene Absenz hat
    stattgefunden. Offene Anträge führt MOCO getrennt, sie kommen nicht mit. Gebaut nach MOCOs OpenAPI-Beschreibung
    (`docs.mocoapp.com/api/docs/v1`). Die Arbeitszeiten aller hat ein Account-Schlüssel mit Leserecht an einem echten
    Konto (8 Personen, ein Jahr) geliefert.

## Wenn es nicht klappt

Soll nennt den Grund (Adresse, Schlüssel, Rechte, zu viele Anfragen: zwei Minuten warten, nicht erreichbar, unlesbar,
mehr als 20.000 Datensätze). Ein zweiter Abruf desselben Zeitraums legt nichts an, abgeschlossene Monate nehmen nichts an.
