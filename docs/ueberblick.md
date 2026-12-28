---
title: "Dokumentation: alle Funktionen"
description: >-
  Der Einstieg in die Doku von Soll: installieren und einrichten, stempeln und planen, Gesetz, Datenschutz und
  Schnittstellen.
---

# Dokumentation

Soll ist eine selbst gehostete Zeiterfassung mit Dienstplan für kleine Betriebe. Hier findest du den Einstieg je
Bereich. Soll ist Open Source, ohne Kosten pro Kopf. Den Rundgang in Bildern zeigt die [Startseite](index.md), zum Ausprobieren gibt es die
[Demo im Browser](https://soll.work/demo/) mit dem Musterbetrieb *Weber Haustechnik*.

## Einrichten

<div class="grid cards" markdown>

- :material-server-outline:{ .lg .middle } **[Installieren](installation.md)**

    ---

    Docker Compose, Podman oder eine Datei · Sicherung und Update

- :material-cog-outline:{ .lg .middle } **[Einrichtung](einrichtung.md)**

    ---

    Betrieb, Module, Standorte, Arbeitszeitmodelle und Mitarbeiter

- :material-login:{ .lg .middle } **[Anmeldung, Rollen und Module](anmeldung.md)**

    ---

    Konten, Einladungen, Passkeys, PIN und wer was darf

- :material-truck-outline:{ .lg .middle } **[Umzug aus anderen Tools](umzug.md)**

    ---

    Zeiten, Urlaub und Salden aus Clockodo, Kimai, Excel und mehr

- :material-tablet:{ .lg .middle } **[Terminal am Eingang](terminal.md)**

    ---

    Tablet oder PC mit PIN, QR-Code oder NFC-Karte

- :material-database-outline:{ .lg .middle } **[Demo-Daten](demo.md)**

    ---

    Zwei Musterbetriebe zum Ausprobieren auf dem eigenen Rechner

</div>

## Benutzen

<div class="grid cards" markdown>

- :material-clock-outline:{ .lg .middle } **[Stempeln](stempeln.md)**

    ---

    Kommen, Pause, Gehen, auch ohne Netz · [Erinnerungen](erinnerungen.md)

- :material-calendar-month-outline:{ .lg .middle } **[Abwesenheiten](abwesenheiten.md)**

    ---

    Urlaub, Krankmeldung, Kinderkrankentage · [Konten](konten.md)

- :material-calendar-range-outline:{ .lg .middle } **[Dienstplan](dienstplan.md)**

    ---

    Schichten planen, prüfen, veröffentlichen und tauschen

- :material-briefcase-outline:{ .lg .middle } **[Projektzeit](projektzeit.md)**

    ---

    [Stoppuhr](stoppuhr.md) · [Auswertung und Nachweis](auswertung.md) · [Haben](haben.md)

- :material-lock-outline:{ .lg .middle } **[Monatsabschluss](monatsabschluss.md)**

    ---

    Bestätigen, abschließen, Stundenzettel und Prüfwert

- :material-currency-eur:{ .lg .middle } **[DATEV-Lohnexport](datev.md)**

    ---

    Bewegungsdaten für LODAS und Lohn und Gehalt

</div>

## Gesetz und Datenschutz

<div class="grid cards" markdown>

- :material-scale-balance:{ .lg .middle } **[Regelwerk](regeln.md)**

    ---

    Jede Regel mit Norm · [Arbeitstag](arbeitstag.md) · [§§ 3 bis 5](pruefung.md) · [Nacht und Sonntag](nacht-sonntag.md)

- :material-account-group-outline:{ .lg .middle } **[Besondere Prüfungen](jugend-mutterschutz.md)**

    ---

    Jugend- und Mutterschutz · [Mindestlohn](mindestlohn.md) · [Bereitschaft](bereitschaft.md)

- :material-calculator-variant-outline:{ .lg .middle } **[Rechnen](konten.md)**

    ---

    Soll und Ist · [Zuschläge](zuschlaege.md) · [Feiertage](feiertage.md) · [Jahreswerte](jahreswerte.md)

- :material-magnify:{ .lg .middle } **[Prüfexport und Auskunft](pruefexport.md)**

    ---

    Daten für Zoll und Arbeitsschutz, Auskunft nach Art. 15 DSGVO

- :material-file-certificate-outline:{ .lg .middle } **[Verfahrensdokumentation](verfahrensdokumentation.md)**

    ---

    Nach den GoBD, aus dem Stand des Betriebs erzeugt

- :material-shield-check-outline:{ .lg .middle } **[Datenschutz-Vorlagen](infoblatt.md)**

    ---

    Infoblatt · [Betriebsvereinbarung](betriebsvereinbarung.md) · [Löschkonzept](loeschkonzept.md)

</div>

## Entwickeln

<div class="grid cards" markdown>

- :material-api:{ .lg .middle } **[REST-API und MCP-Server](api.md)**

    ---

    Zugänge mit den Rechten deiner Rolle, OpenAPI und MCP

- :material-code-tags:{ .lg .middle } **[Entwicklung](entwicklung.md)**

    ---

    Aufbau und Befehle · [Audit-Kette](audit-kette.md) · [Gesetzeswächter](gesetzeswaechter.md)

- :material-source-pull:{ .lg .middle } **[Mitwirken](mitwirken.md)**

    ---

    Pull Requests und Review

- :material-map-outline:{ .lg .middle } **[Roadmap](roadmap.md)**

    ---

    Was als Nächstes kommt und was bewusst nicht

</div>

## Was Soll besonders macht

- **Prüfung nach Paragraph:** Höchstarbeitszeit (§ 3 ArbZG), Pausen (§ 4 ArbZG), Ruhezeit
  (§ 5 ArbZG), Nacht-, Sonn- und Feiertagsarbeit, Mindestlohn, Minijob-Grenze, Jugendschutz und
  Mutterschutz – jeder Befund nennt die konkrete Norm im [Regelwerk](regeln.md).
- **Unveränderlicher Monatsabschluss:** Jede Schreiboperation hängt an die
  [Audit-Kette](audit-kette.md) an; Beschäftigte bestätigen ihren Monat und erhalten auf dem
  Stundenzettel einen Prüfwert, der nachträgliche Änderungen aufdeckt.
- **Modulare Einrichtung:** Arbeitszeit, [Dienstplan](dienstplan.md), [Projektzeit](projektzeit.md)
  und [Terminal](terminal.md) lassen sich je Betrieb einzeln ein- und ausschalten.
- **Reibungsloser Umzug:** Zeiten, Abwesenheiten, Kunden, Aufträge, Tätigkeiten, Schichten und
  Salden zum Stichtag aus anderen Tools oder Excel/CSV übernehmen ([Umzug](umzug.md)).
- **Selbst gehostet & ohne Kosten pro Kopf:** Läuft als einzelner Container mit SQLite auf deinem
  eigenen Server oder NAS ([Installation](installation.md)).

## Funktionen im Überblick

| Bereich | Was Soll abdeckt | Seite |
| --- | --- | --- |
| Stempeln & Zeiten | Kommen, Pause, Gehen im Web, als PWA offline und mit Korrekturgrund | [Stempeln](stempeln.md) |
| Terminal am Eingang | Android-Tablet mit PIN, QR-Code oder NFC-Karte, oder PC mit USB-Leser; auch ohne Netz | [Terminal](terminal.md) |
| Abwesenheiten & Konten | Urlaub mit Verfallshinweis, Krankmeldung/eAU, Kinderkrankentage, Überstundenkonto | [Abwesenheiten](abwesenheiten.md) |
| Dienstplan | Schichtvorlagen, Bedarf je Rolle, Arbeitszeitprüfung beim Planen, Schichttausch, Soll aus dem Plan, iCal-Feed | [Dienstplan](dienstplan.md) |
| Projektzeit | Kunden, Aufträge mit Budgetwarnung, Stoppuhr, Stundennachweis mit Unterschrift | [Projektzeit](projektzeit.md) |
| Monatsabschluss & Export | Bestätigung, Abschluss, Stundenzettel-PDF, Prüfexport und GoBD-Verfahrensdokumentation | [Monatsabschluss](monatsabschluss.md) |
| Lohn & Buchhaltung | DATEV-Lohnexport (LODAS / Lohn und Gehalt) mit Zuschlägen nach § 3b EStG | [DATEV-Lohnexport](datev.md) |
| Datenschutz & Betrieb | Infoblatt für Beschäftigte, Vorlage Betriebsvereinbarung, Löschkonzept | [Löschkonzept](loeschkonzept.md) |
| Schnittstellen | Versionierte REST-API und schreibgeschützter MCP-Server für KI-Assistenten | [REST-API und MCP-Server](api.md) |

## Schnellstart

```sh
mkdir soll && cd soll
curl -fsSLO https://raw.githubusercontent.com/Speicherstadt/soll/main/deploy/compose.yaml
curl -fsSL -o soll.env https://raw.githubusercontent.com/Speicherstadt/soll/main/deploy/soll.env.example
# in soll.env: SOLL_SECRET_KEY (openssl rand -base64 32) und SOLL_URL eintragen
docker compose up -d
```

Alle Details zu Podman, Backup und Reverse Proxy stehen in der [Installation](installation.md); zum
unverbindlichen Ausprobieren gibt es [Demo-Daten](demo.md).
