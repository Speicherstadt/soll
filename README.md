<div align="center">

<h1>Soll – Zeiterfassung und Dienstplan für dein Team.</h1>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/heute-dark-desktop.png">
  <img src="docs/assets/screenshots/heute-light-desktop.png" alt="Soll auf dem Desktop: Stempeln mit laufender Arbeitszeit, Pausenhinweis nach § 4 ArbZG und Projekt-Stoppuhr" width="900">
</picture>

**Open-Source-Zeiterfassung mit Dienstplan, selbst gehostet: für kleine Betriebe.**

Stempeln im Web, am Handy und am Tablet, Prüfung nach Arbeitszeitgesetz mit Paragraph, Monatsabschluss mit Prüfwert
und DATEV-Export. Auf deinem Server, ohne Kosten pro Kopf.

[![Neuestes Release](https://img.shields.io/github/v/release/Speicherstadt/soll?label=Release)](https://github.com/Speicherstadt/soll/releases/latest)
[![CI](https://github.com/Speicherstadt/soll/actions/workflows/ci.yml/badge.svg)](https://github.com/Speicherstadt/soll/actions/workflows/ci.yml)
[![Lizenz: AGPL-3.0](https://img.shields.io/badge/Lizenz-AGPL--3.0-blue)](LICENSE)
[![Doku](https://img.shields.io/badge/Doku-soll.work-4f46e5?logo=zensical&logoColor=white)](https://soll.work/)

[Warum?](#warum-soll) •
[Funktionen](#funktionen) •
[Schnellstart](#schnellstart) •
[FAQ](#faq) •
[Dokumentation](https://soll.work/) •
[Entwicklung](#entwicklung)

🖱️ **[Demo ausprobieren](https://soll.work/demo/)**: mit Beispieldaten, im Browser, ohne Installation •
🖼️ **[Rundgang in Bildern](https://soll.work/)**

<sub>English: self-hosted open-source time tracking and shift planning for small businesses in Germany, built around the BAG ruling (1 ABR 22/21) and German labour law (ArbZG, MiLoG, JArbSchG, MuSchG, BUrlG). Clock in via web, offline-capable PWA, or a shared tablet terminal, close months with a tamper-evident hash chain, and export payroll data to DATEV. The app supports German, English, Turkish, Polish, Ukrainian and Arabic (RTL); the [documentation](https://soll.work/) is in German.</sub>

</div>

> [!NOTE]
> Das Image liegt auf Docker Hub (`tristanteu/soll`) und unter `ghcr.io/speicherstadt/soll`, die Änderungen je Version
> stehen beim [neuesten Release](https://github.com/Speicherstadt/soll/releases/latest). Was als
> Nächstes kommt, steht in der [Roadmap](https://soll.work/roadmap.html).

## Warum Soll?

**Arbeitszeit erfassen, wie es das Gesetz verlangt – auf deinem eigenen Server.** 🇩🇪 🇪🇺

Seit dem Beschluss des Bundesarbeitsgerichts (BAG, 13.09.2022, 1 ABR 22/21) müssen Betriebe Beginn, Ende und Dauer
der Arbeitszeit erfassen. Soll ist die Open-Source-Lösung dafür: eine Web-App, die du auf deinem eigenen Server oder
NAS betreibst.

**Für wen?** Kleine Betriebe mit 2 bis 50 Beschäftigten, mit oder ohne Schichtplan, auch mit Minijobs, Jugendlichen
und Projektarbeit für Kunden.

- **Prüfung nach Paragraph statt Rätselraten:** Höchstarbeitszeit (§ 3 ArbZG), Pausen (§ 4 ArbZG), Ruhezeit (§ 5 ArbZG), Nacht-, Sonn- und Feiertage, Mindestlohn, Minijob-Grenze, Jugendschutz und Mutterschutz – jeder Befund nennt die konkrete Norm ([Regelwerk](https://soll.work/regeln.html)).
- **Unveränderlicher Monatsabschluss (GoBD):** Jede Schreiboperation hängt an der [Audit-Kette](https://soll.work/audit-kette.html); Beschäftigte bestätigen ihren Monat und erhalten auf dem Stundenzettel einen Prüfwert, der nachträgliche Änderungen aufdeckt.
- **Modular für jeden Betrieb:** Arbeitszeit, Dienstplan, Projektzeit und Terminal lassen sich einzeln ein- und ausschalten; wer nur Projektzeit oder nur Stempeln braucht, sieht auch nur das.
- **Keine Kosten pro Kopf:** 2 oder 50 Beschäftigte laufen auf derselben Instanz; bezahlt wird nur der eigene Server.

## Funktionen

Kurz je Bereich; alle Details stehen auf der verlinkten Seite der [Dokumentation](https://soll.work/).

| Bereich | Was Soll kann |
|---|---|
| ⏱️ [Stempeln](https://soll.work/stempeln.html) | Kommen, Pause und Gehen im Browser oder als PWA auf dem Handy (auch offline mit signierter Warteschlange), Nachtrag und Korrektur mit Pflichtgrund, Tag und Woche je Person mit Soll, Ist und Saldo; Inhaber und Planer sehen unter Heute, wer da ist und was zu tun ist |
| 📱 [Terminal](https://soll.work/terminal.html) | Geteiltes Android-Tablet am Eingang mit PIN, QR-Code oder NFC-Karte, oder ein PC mit USB-Leser für Transponder; auch ohne Netz |
| ⚖️ [Prüfung](https://soll.work/pruefung.html) · [Bereitschaft](https://soll.work/bereitschaft.html) · [Nacht & Sonntag](https://soll.work/nacht-sonntag.html) | Tägliche Prüfung von Höchstarbeitszeit, Pausen und Ruhezeit nach [Regelwerk](https://soll.work/regeln.html); beim Einplanen auch Nacht, Sonntag, [Mindestlohn & Minijob](https://soll.work/mindestlohn.html), [JArbSchG & MuSchG](https://soll.work/jugend-mutterschutz.html) und [Feiertagen](https://soll.work/feiertage.html) je Bundesland |
| 🌴 [Abwesenheiten](https://soll.work/abwesenheiten.html) · [Konten](https://soll.work/konten.html) | Urlaub mit Verfallshinweis (EuGH / BAG), Krankmeldung und eAU-Frist, Kinderkrankentage, Überstundenkonto und Teamkalender |
| 📅 [Dienstplan](https://soll.work/dienstplan.html) | Schichtvorlagen, Bedarf je Rolle, Feiertage am Standort, Arbeitszeitprüfung bereits beim Einplanen, Entwurf und Veröffentlichung, Schichttausch, Soll aus dem Plan und iCal-Kalender-Feed |
| 💼 [Projektzeit](https://soll.work/projektzeit.html) | Kunden, Aufträge mit Budgetwarnung und Farbe, Tätigkeiten, Stundensätze, Stoppuhr (am Handy gleich unter dem Stempelknopf, ohne Arbeitszeit mit der laufenden Woche) mit Vorschlägen aus früheren Notizen, Nachtrag mit Dauer und aus Lücken der gestempelten Zeit, Auswertung nach Zeitraum, Kunde und Auftrag mit Diagramm, CSV und PDF, Auslastung (ohne Beschäftigte die eigenen gebuchten Stunden), Stundennachweis-PDF mit Unterschrift und Übergabe an [Haben](https://github.com/Speicherstadt/haben) |
| 🔒 [Monatsabschluss](https://soll.work/monatsabschluss.html) · [Prüfexport](https://soll.work/pruefexport.html) | Bestätigung durch Beschäftigte, Abschluss durch den Betrieb, einzeln oder für mehrere Personen zusammen aus einer Liste, Stundenzettel-PDF mit Prüfwert und Prüfseite, [Verfahrensdokumentation](https://soll.work/verfahrensdokumentation.html) nach GoBD |
| 💶 [DATEV-Lohnexport](https://soll.work/datev.html) | Bewegungsdaten für LODAS und Lohn und Gehalt mit [steuerfreien Zuschlägen nach § 3b EStG](https://soll.work/zuschlaege.html) aus abgeschlossenen Monaten |
| 🛡️ [Datenschutz](https://soll.work/loeschkonzept.html) | [Infoblatt für Beschäftigte](https://soll.work/infoblatt.html), [Vorlage Betriebsvereinbarung](https://soll.work/betriebsvereinbarung.html), automatische Aussonderung abgelaufener Monate und DSGVO-Auskunft |

Außerdem: [Erinnerungen](https://soll.work/erinnerungen.html) per Web Push und E-Mail bei fehlender Stempelung,
fälliger Pause, offenem Monat oder fehlender Bescheinigung;
[Anmeldung](https://soll.work/anmeldung.html) mit Passkey oder Passwort, Einladungslinks, Rollen und Austritt;
[Einrichtung](https://soll.work/einrichtung.html) in sechs Sprachen (`de`, `en`, `tr`, `pl`, `uk`, `ar` von rechts
nach links); versionierte [REST-API](https://soll.work/api.html) mit OpenAPI und schreibgeschützter MCP-Server für
KI-Assistenten.

## Screenshots

<table>
  <tr>
    <td width="50%"><a href="docs/assets/screenshots/dienstplan-light-desktop.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/dienstplan-dark-desktop.png"><img src="docs/assets/screenshots/dienstplan-light-desktop.png" alt="Dienstplan mit Schichten je Person und Wochentag sowie Arbeitszeitprüfung"></picture></a><br><sub><b>Dienstplan</b>: Schichten planen mit Prüfung nach ArbZG</sub></td>
    <td width="50%"><a href="docs/assets/screenshots/projekte-light-desktop.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/projekte-dark-desktop.png"><img src="docs/assets/screenshots/projekte-light-desktop.png" alt="Projekte mit Aufträgen, Budgetanzeige und Verbrauchsstatus"></picture></a><br><sub><b>Projekte</b>: Aufträge, Budgets, Stundennachweise und Übergabe</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/assets/screenshots/monat-light-desktop.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/monat-dark-desktop.png"><img src="docs/assets/screenshots/monat-light-desktop.png" alt="Monatsabschluss mit Soll, Ist, Saldo, Bestätigung, Stundenzettel-PDF und Prüfwert"></picture></a><br><sub><b>Monatsabschluss</b>: Soll, Ist, Saldo, PDF und Prüfwert</sub></td>
    <td width="50%"><a href="docs/assets/screenshots/abwesenheiten-light-desktop.png?raw=true"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/abwesenheiten-dark-desktop.png"><img src="docs/assets/screenshots/abwesenheiten-light-desktop.png" alt="Abwesenheiten mit Resturlaub, Überstunden, Kinderkrankentagen, Antrag und Teamkalender"></picture></a><br><sub><b>Abwesenheiten</b>: Konten, Urlaubsantrag, Krankmeldung und Teamkalender</sub></td>
  </tr>
</table>

## Umzug aus anderen Tools

Alle Daten werden in einem geführten [Umzugs-Assistenten](https://soll.work/umzug.html) vorab geprüft (Probelauf ohne Schreiben, Dubletten-Schutz, Aufbewahrung der Originaldatei unter ihrem SHA-256).

| Werkzeug | Weg | Was übernommen wird |
|---|---|---|
| **Clockodo** | API & CSV | Mitarbeiter, Zeiten, Abwesenheiten, Kunden, Projekte und Leistungen |
| **Kimai** | REST-API | Kunden, Projekte, Tätigkeiten und Zeitbuchungen als Zeiten & Projektzeit |
| **Personio** | API v2 & Excel/CSV | Mitarbeiter, Anwesenheiten mit Pausen, Abwesenheiten mit halben Tagen |
| **MOCO** | API | Mitarbeiter, Arbeitszeiten mit Pausen, Abwesenheiten mit halben Tagen |
| **Papershift · Planday · Crewmeister** | API & Excel/CSV | Mitarbeiter, Zeiten, Abwesenheiten und geplante Schichten (Planday, Crewmeister) |
| **Toggl Track · Clockify** | API & CSV | Kunden, Projekte und Zeiten (Solo-Modus) |
| **Excel / CSV & Soll-CSV** | Datei | Freie Spaltenzuordnung (`.xlsx`/`.csv`) sowie Vorlagen für Salden zum Stichtag |

## Schnellstart

Soll läuft als ein Container mit SQLite, ohne Datenbankserver, für `amd64` und `arm64`. Du brauchst einen Rechner mit
Docker (mit Compose) oder Podman ab 4.4, eine Adresse mit HTTPS davor, denn Passkeys und die Offline-App funktionieren
nur über HTTPS, und einen Schlüssel (`openssl rand -base64 32`).

- **Docker Compose:** `compose.yaml` und `soll.env.example` (als `soll.env`) aus `deploy/` holen, `SOLL_SECRET_KEY` und
  `SOLL_URL` eintragen, dann `docker compose up -d`. Der Server sichert sich täglich selbst. Die Befehle stehen unter
  [Docker Compose](https://soll.work/installation.html#docker-compose).
- **Podman Quadlet:** Container, Volume und tägliche Sicherung als systemd-Timer unter
  [Podman Quadlet](https://soll.work/installation.html#podman-quadlet).
- **Ohne Container:** mit Bun aus dem Repository gebaut,
  [als einzelne Datei](https://soll.work/installation.html#als-einzelne-datei).

Danach führt die App beim ersten Aufruf durch die [Einrichtung](https://soll.work/einrichtung.html). Sicherung
(`docker compose exec soll soll backup`, im laufenden Betrieb), Wiederherstellung, Updates und alle
Umgebungsvariablen stehen in der [Installationsanleitung](https://soll.work/installation.html). Zum lokalen
Ausprobieren mit zwei Musterbetrieben gibt es [Demo-Daten](https://soll.work/demo.html) (`bun run demo`).

> [!IMPORTANT]
> Bewahre den Schlüssel (`SOLL_SECRET_KEY`) getrennt von der Datenbank auf, etwa im Passwortmanager. Ohne ihn startet
> Soll nicht, und eine Sicherung startet nur mit demselben Schlüssel wieder.

## FAQ

<details>
<summary><b>Muss ich die Arbeitszeit meiner Beschäftigten erfassen?</b></summary>

Ja. Seit dem Beschluss des Bundesarbeitsgerichts vom 13.09.2022 (1 ABR 22/21) gilt die Pflicht zur Erfassung von Beginn, Ende und Dauer für jeden Betrieb, für Minijobs bereits länger nach § 17 MiLoG.
</details>

<details>
<summary><b>Wie verhindert Soll nachträgliche Manipulationen (GoBD)?</b></summary>

Jede Schreiboperation hängt in derselben Transaktion ein Glied an die [Audit-Kette](https://soll.work/audit-kette.html) an. Nach dem [Monatsabschluss](https://soll.work/monatsabschluss.html) sind Zeiten gesperrt (Korrekturen laufen als Gegeneintrag mit Grund), und der Stundenzettel-PDF enthält einen Prüfwert, mit dem Beschäftigte den Stand auf der Prüfseite unabhängig verifizieren können. Die [Verfahrensdokumentation](https://soll.work/verfahrensdokumentation.html) entsteht direkt aus dem Betriebsstand.
</details>

<details>
<summary><b>Brauche ich eine eigene Stempeluhr?</b></summary>

Nein. Neben Browser und Handy-PWA reicht ein Android-Tablet am Eingang; gestempelt wird mit PIN, QR-Code oder NFC-Karte ([Terminal](https://soll.work/terminal.html)).
</details>

<details>
<summary><b>Werden meine Zugangsdaten beim Import aus anderen Tools gespeichert?</b></summary>

Nein. API-Tokens und Zugänge für den [Umzug](https://soll.work/umzug.html) werden nur für den jeweiligen Abruf verwendet und nirgends gespeichert.
</details>

<details>
<summary><b>Kann ich Soll mit Haben verbinden?</b></summary>

Ja. Abgerechnete Projektzeiten lassen sich als Leistungspositionen an [Haben](https://github.com/Speicherstadt/haben) übergeben, und auf Wunsch gleicht Soll die Kunden aus Haben laufend ab ([Projektzeit](https://soll.work/projektzeit.html)).
</details>

## Dokumentation

Alles im Detail, mit Suche: **https://soll.work/**. Zum Hintergrund der Prüfung: wie aus Stempelungen ein
[Arbeitstag](https://soll.work/arbeitstag.html) wird, die [Jahreswerte](https://soll.work/jahreswerte.html) mit
Gültigkeit und der [Gesetzeswächter](https://soll.work/gesetzeswaechter.html), der die Normen hinter den Regeln
beobachtet.

## Entwicklung

[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)](https://bun.sh)
[![Hono](https://img.shields.io/badge/Hono-e36002?logo=hono&logoColor=white)](https://hono.dev)
[![SolidJS](https://img.shields.io/badge/Solid%202-2c4f7c?logo=solid&logoColor=white)](https://www.solidjs.com)
[![SQLite](https://img.shields.io/badge/SQLite-Drizzle-003b57?logo=sqlite&logoColor=white)](https://orm.drizzle.team)

```bash
bun install
bun run check        # Typen, Lint, Solid-2-Prüfung, Tests, Build
bun run e2e          # Playwright: desktop, phone, terminal
bun run demo         # Demo-Daten: Weber Haustechnik & Café Elbblick
```

Aufbau, Befehle und Konventionen stehen unter [Entwicklung](https://soll.work/entwicklung.html), Hinweise für Agenten
in [AGENTS.md](AGENTS.md).

| Paket | Inhalt |
|---|---|
| `packages/arbeitszeit` | Prüfregeln, Feiertage, Jahreswerte, Soll/Ist, Konten, Zuschläge (reine Funktionen) |
| `packages/import` | Parser für Soll-CSV, Excel/CSV, Clockodo, Kimai, Personio, MOCO, Papershift, Planday, Crewmeister, Toggl, Clockify |
| `packages/export` | DATEV-ASCII, CSV, PDF (Stundenzettel, Prüfexport, Stundennachweis, Stundenzettel für den Kunden, Verfahrensdokumentation) |
| `packages/ui` | UI-Komponenten nach `DESIGN.md` (Solid 2, Tailwind 4) |
| `apps/server` | Hono-API, Drizzle mit SQLite (WAL), Better Auth, Audit-Kette |
| `apps/web` | Solid-2-SPA/PWA, Terminal-Ansicht, Offline-Warteschlange |

## Mitwirken

Fehler und Ideen gern als [Issue](https://github.com/Speicherstadt/soll/issues). Programmieren musst du dafür nicht:
Fehler melden, die Doku korrigieren und neue Versionen testen hilft genauso. Wer mitbauen will, sucht sich eine Aufgabe
im [Board](https://github.com/orgs/Speicherstadt/projects/11) aus, etwa mit dem Label `einstieg`, und
kommentiert im Issue `/übernehmen`. Was vor einem Pull Request laufen muss und was er enthält, steht unter [Mitwirken](https://soll.work/mitwirken.html).

---

<div align="center">

⭐ **Gefällt dir Soll?** Ein [Stern auf GitHub](https://github.com/Speicherstadt/soll) hilft anderen, es zu finden.

[Fehler melden](https://github.com/Speicherstadt/soll/issues/new)

Weitere Open-Source-Apps für deinen eigenen Server: **[speicherstadt.org](https://speicherstadt.org)**

<sub>Lizenz: <a href="LICENSE">AGPL-3.0</a> · © Tristan Teufel und Mitwirkende · Spiegel: <a href="https://git.speicherstadt.org/speicherstadt/soll">git.speicherstadt.org</a><br>
Soll ist keine Rechtsberatung. Einstellungen nach Arbeitszeitgesetz, Zuschläge und Aufbewahrungsfristen vor dem Echtbetrieb prüfen.<br>
DATEV, Clockodo, Kimai, Personio, MOCO, Papershift, Planday, Crewmeister, Toggl und Clockify sind Marken ihrer jeweiligen Inhaber; Soll steht in keiner Verbindung zu diesen Unternehmen.</sub>

</div>
