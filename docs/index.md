---
title: Zeiterfassung und Dienstplan, selbst gehostet
description: >-
  Soll erfasst Arbeitszeit auf deinem Server: Stempeln im Browser, am Handy und am Tablet, Prüfung nach
  Arbeitszeitgesetz, Dienstplan, Monatsabschluss mit Prüfwert und DATEV-Export. Ein Rundgang in Bildern.
hide:
  - navigation
  - toc
---

<!-- Die Seite zum Weitergeben: was Soll kann, in Bildern. Details stehen auf den verlinkten Seiten und in
     ueberblick.md; die Bilder schreibt der Workflow „Update screenshots“ (entwicklung.md). -->

<div class="showcase-hero" markdown>

<p class="showcase-kicker">Open-Source-Zeiterfassung mit Dienstplan, selbst gehostet</p>

# Arbeitszeit erfassen, wie es das Gesetz verlangt.

<p class="showcase-claim">Stempeln im Browser, am Handy und am Tablet, Prüfung nach Arbeitszeitgesetz mit Paragraph,
Urlaub und Krankmeldung, Monatsabschluss mit Prüfwert und Lohndaten für DATEV. Auf deinem eigenen Server, ohne Kosten
pro Kopf.</p>

<a href="https://soll.work/demo/" class="md-button md-button--primary">Demo ausprobieren</a> [Rundgang starten](#rundgang){ .md-button } [Installieren](installation.md){ .md-button } [Alle Funktionen im Detail](ueberblick.md){ .md-button }

<p class="showcase-hinweis">Als fertiges Image für amd64 und arm64. Was neu ist, steht beim
<a href="https://github.com/Speicherstadt/soll/releases/latest">neuesten Release</a>.</p>

</div>

<div class="showcase-shot showcase-shot--hero" markdown>
![„Heute“ am Desktop: eingestempelt seit 07:03 mit 3:42 gearbeiteter Zeit, Soll, Ist und Pause, der Hinweis „Pause fällig in 2:18“ nach § 4 ArbZG, daneben die Stoppuhr mit Auftrag und Tätigkeit](assets/screenshots/heute-light-desktop.png#only-light){ width="2560" height="1600" }
![„Heute“ am Desktop: eingestempelt seit 07:03 mit 3:42 gearbeiteter Zeit, Soll, Ist und Pause, der Hinweis „Pause fällig in 2:18“ nach § 4 ArbZG, daneben die Stoppuhr mit Auftrag und Tätigkeit](assets/screenshots/heute-dark-desktop.png#only-dark){ width="2560" height="1600" }
</div>

<div class="showcase-feature" id="rundgang" markdown>
<div markdown>
<span class="showcase-kicker">Stempeln</span>

## Kommen, Pause, Gehen: ein Knopf

Der große Knopf zeigt immer den nächsten Schritt, im Browser, am Tablet und als App auf dem Handy, auch ohne
Netz. Darüber stehen Soll, Ist und Pause und der nächste Befund mit seiner Norm, etwa wann die Pause fällig ist. Soll
stempelt nie selbst aus.

[Stempeln](stempeln.md) · [Ohne Netz](stempeln.md#ohne-netz) · [Erinnerungen](erinnerungen.md)
</div>
<div class="showcase-phone" markdown>
![„Heute“ am Handy: eingestempelt seit 07:03, die Knöpfe „Pause starten“ und „Gehen“, Soll, Ist und Pause, der Hinweis „Pause fällig in 2:18“ nach § 4 ArbZG und die Stempelung „Kommen“](assets/screenshots/heute-light-phone.png#only-light){ width="824" height="1830" loading="lazy" }
![„Heute“ am Handy: eingestempelt seit 07:03, die Knöpfe „Pause starten“ und „Gehen“, Soll, Ist und Pause, der Hinweis „Pause fällig in 2:18“ nach § 4 ArbZG und die Stempelung „Kommen“](assets/screenshots/heute-dark-phone.png#only-dark){ width="824" height="1830" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Zeiten und Prüfung</span>

## Jeder Tag geprüft, jeder Befund mit Paragraph

Soll prüft an jedem Tag Höchstarbeitszeit, Ruhepausen und Ruhezeit nach §§ 3 bis 5 ArbZG. Beim
Einplanen im [Dienstplan](dienstplan.md) kommen Nacht-, Sonn- und Feiertagsarbeit, Mindestlohn,
Minijob-Grenze, Jugendschutz und Mutterschutz dazu. Jeder Befund nennt Regel, Norm und Schwere
(Hinweis oder Verstoß). Nachtrag und Korrektur brauchen einen Grund, und jede Änderung bleibt sichtbar.

[Prüfung nach §§ 3 bis 5 ArbZG](pruefung.md) · [Regelwerk](regeln.md) · [Nachtragen und Ändern](stempeln.md#nachtragen-und-andern)
</div>
<div class="showcase-shot" markdown>
![„Zeiten“ am Desktop: der Tag von Anna Brandt mit Ist 2:50, Soll 6:00, Beginn 07:55, Tagesverlauf, der Stempelung „Kommen“ und „Geprüft, keine Befunde“](assets/screenshots/zeiten-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![„Zeiten“ am Desktop: der Tag von Anna Brandt mit Ist 2:50, Soll 6:00, Beginn 07:55, Tagesverlauf, der Stempelung „Kommen“ und „Geprüft, keine Befunde“](assets/screenshots/zeiten-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Abwesenheiten und Konten</span>

## Urlaub, Krankmeldung und Überstunden an einem Ort

Jede Person beantragt Urlaub, meldet sich krank und sieht Resturlaub, Überstunden und Kinderkrankentage. Inhaber
und Planer geben Anträge frei. Der Teamkalender zeigt für vier Wochen, wer fehlt, jede Abwesenheit nur als
„abwesend“.

[Abwesenheiten](abwesenheiten.md) · [Teamkalender](abwesenheiten.md#teamkalender) · [Soll, Ist und Konten](konten.md)
</div>
<div class="showcase-shot" markdown>
![„Abwesenheiten“ am Desktop: Kacheln für Resturlaub, Überstunden und Kinderkrankentage, der Überstundenverlauf von August bis Oktober, der Teamkalender und das Formular „Urlaub beantragen“](assets/screenshots/abwesenheiten-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![„Abwesenheiten“ am Desktop: Kacheln für Resturlaub, Überstunden und Kinderkrankentage, der Überstundenverlauf von August bis Oktober, der Teamkalender und das Formular „Urlaub beantragen“](assets/screenshots/abwesenheiten-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Dienstplan</span>

## Schichten planen, beim Einplanen geprüft

Mit dem Modul Dienstplan plant der Betrieb die Schichten einer Woche je Standort, mit Schichtvorlagen und Bedarf
je Rolle. Jede geplante Schicht läuft durch dieselben Regeln wie gestempelte Zeiten, sobald sie im Plan steht. Nach dem
Veröffentlichen sehen die Beschäftigten ihre Schichten, auch im eigenen Kalender, und können sie tauschen.

[Dienstplan](dienstplan.md) · [Veröffentlichen](dienstplan.md#veroffentlichen) · [Schichten tauschen](dienstplan.md#schichten-tauschen)
</div>
<div class="showcase-shot" markdown>
![Dienstplan des Café Elbblick am Desktop: die Woche vom 23. bis 29. November 2026, je Person eine Zeile mit Schichten wie „12:00–20:00 Service“, darüber Drucken, Vollbild, Kalender, Vorlagen und Bedarf](assets/screenshots/dienstplan-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![Dienstplan des Café Elbblick am Desktop: die Woche vom 23. bis 29. November 2026, je Person eine Zeile mit Schichten wie „12:00–20:00 Service“, darüber Drucken, Vollbild, Kalender, Vorlagen und Bedarf](assets/screenshots/dienstplan-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Projektzeit</span>

## Stunden auf Kunden und Aufträge buchen

Kunden, Aufträge, Tätigkeiten und Stundensätze legt der Betrieb unter Projekte an, gebucht wird mit der Stoppuhr
unter Heute. Ein Auftrag kann ein Budget in Stunden oder Euro haben: Ab der Schwelle zeigt Soll eine Warnung, ab
100 % heißt es aufgebraucht. Für den Kunden gibt es den Stundennachweis als PDF mit Unterschrift.

[Projektzeit](projektzeit.md) · [Budgets](projektzeit.md#budgets) · [Stundennachweis](projektzeit.md#stundennachweis)
</div>
<div class="showcase-shot" markdown>
![„Projekte“ am Desktop: drei Aufträge, drei Kunden und sechs Tätigkeiten als Kacheln, darunter die Liste der Aufträge mit Budget, „Warnung ab 80 %“ und zwei als „aufgebraucht“ markierten Budgets](assets/screenshots/projekte-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![„Projekte“ am Desktop: drei Aufträge, drei Kunden und sechs Tätigkeiten als Kacheln, darunter die Liste der Aufträge mit Budget, „Warnung ab 80 %“ und zwei als „aufgebraucht“ markierten Budgets](assets/screenshots/projekte-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Monatsabschluss</span>

## Bestätigt, abgeschlossen, gesperrt

Am Ende des Monats bestätigt jede Person ihre Zeiten, danach schließt der Betrieb den Monat ab. Ab dann ist er
gesperrt, eine Korrektur geht nur noch als Gegeneintrag. Die Person bekommt ihren Stundenzettel als PDF, und aus
abgeschlossenen Monaten entsteht der Lohnexport für DATEV.

[Monatsabschluss](monatsabschluss.md) · [Stundenzettel](monatsabschluss.md#stundenzettel) · [DATEV-Lohnexport](datev.md)
</div>
<div class="showcase-shot" markdown>
![Monatsabschluss Oktober 2026 von Sandra Kowalski am Desktop: von ihr bestätigt und von Jonas Weber abgeschlossen, Soll 171:36, Ist 169:18, Saldo −2:18, der Monatsverlauf als Balken je Tag und der Knopf „Stundenzettel (PDF)“](assets/screenshots/monat-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![Monatsabschluss Oktober 2026 von Sandra Kowalski am Desktop: von ihr bestätigt und von Jonas Weber abgeschlossen, Soll 171:36, Ist 169:18, Saldo −2:18, der Monatsverlauf als Balken je Tag und der Knopf „Stundenzettel (PDF)“](assets/screenshots/monat-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Prüfwert</span>

## Jede spätere Änderung fällt auf

Auf dem Stundenzettel steht ein Prüfwert, das Kettenglied des Abschlusses in der Audit-Kette. Auf der Prüfseite
gibt man ihn ein, ohne Anmeldung: Auch wer ausgeschieden ist, prüft seinen Monat. Die Antwort ist „Übereinstimmend“
oder eine Abweichung mit Grund.

[Prüfwert und Prüfseite](monatsabschluss.md#prufwert-und-prufseite) · [Audit-Kette](audit-kette.md) · [Prüfexport](pruefexport.md)
</div>
<div class="showcase-shot" markdown>
![Die Prüfseite am Desktop: Kennung des Betriebs und Prüfwert vom Stundenzettel eingegeben, darunter „Übereinstimmend“ für Oktober 2026 von Sandra Kowalski bei Weber Haustechnik](assets/screenshots/pruefen-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![Die Prüfseite am Desktop: Kennung des Betriebs und Prüfwert vom Stundenzettel eingegeben, darunter „Übereinstimmend“ für Oktober 2026 von Sandra Kowalski bei Weber Haustechnik](assets/screenshots/pruefen-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature showcase-feature--flip" markdown>
<div markdown>
<span class="showcase-kicker">Terminal</span>

## Ein Tablet am Eingang

Ein Tablet im Querformat wird zum Terminal. Wer dort stempelt, braucht kein eigenes Handy und keine Anmeldung:
PIN, QR-Code oder NFC-Karte erkennen die Person, ein Tipp stempelt. Das geht auch ohne Netz.

[Terminal](terminal.md) · [PIN und QR-Code](terminal.md#pin-und-qr-code) · [NFC-Karten](terminal.md#nfc-karten) · [USB-Leser](terminal.md#usb-leser)
</div>
<div class="showcase-shot" markdown>
![Das Terminal des Café Elbblick im Querformat: links Standort „Tresen“, „Verbunden“, die Uhrzeit 10:45 und das Datum, rechts das Ziffernfeld für die PIN](assets/screenshots/terminal-light-terminal.png#only-light){ width="2560" height="1600" loading="lazy" }
![Das Terminal des Café Elbblick im Querformat: links Standort „Tresen“, „Verbunden“, die Uhrzeit 10:45 und das Datum, rechts das Ziffernfeld für die PIN](assets/screenshots/terminal-dark-terminal.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-feature" markdown>
<div markdown>
<span class="showcase-kicker">Module und Einrichtung</span>

## Nur einschalten, was dein Betrieb braucht

Arbeitszeit, Dienstplan, Projektzeit und Terminal schaltet der Inhaber einzeln, zuerst über die Fragen der
Einrichtung, später unter Einstellungen. Die Navigation zeigt nur die Bereiche der eingeschalteten Module; die Daten
eines abgeschalteten Moduls bleiben erhalten. Zeiten, Abwesenheiten und Aufträge aus dem bisherigen Tool übernimmt
der Umzug.

[Einrichtung](einrichtung.md) · [Module](anmeldung.md#module) · [Umzug aus anderen Tools](umzug.md)
</div>
<div class="showcase-shot" markdown>
![„Einstellungen“ des Inhabers am Desktop: die Module Arbeitszeit, Dienstplan, Projektzeit und Terminal zum Ankreuzen, daneben Tagessoll, Erinnerungen und die Einstellungen zur Prüfung nach dem Arbeitszeitgesetz](assets/screenshots/einstellungen-light-desktop.png#only-light){ width="2560" height="1600" loading="lazy" }
![„Einstellungen“ des Inhabers am Desktop: die Module Arbeitszeit, Dienstplan, Projektzeit und Terminal zum Ankreuzen, daneben Tagessoll, Erinnerungen und die Einstellungen zur Prüfung nach dem Arbeitszeitgesetz](assets/screenshots/einstellungen-dark-desktop.png#only-dark){ width="2560" height="1600" loading="lazy" }
</div>
</div>

<div class="showcase-center" markdown>

## Für wen?

</div>

<div class="showcase-cards" markdown>
<div markdown>
**🏢 Kleine Betriebe**

2 bis 50 Beschäftigte auf einer Instanz, mit oder ohne Schichtplan. Bezahlt wird nur der eigene Server.
</div>
<div markdown>
**🧑‍🍳 Mit Minijobs und Jugendlichen**

[Mindestlohn und Minijob-Grenze](mindestlohn.md), [Jugendarbeitsschutz und Mutterschutz](jugend-mutterschutz.md) prüft
Soll beim Einplanen im Dienstplan mit.
</div>
<div markdown>
**💼 Wer für Kunden arbeitet**

[Projektzeit](projektzeit.md) mit Stoppuhr und Stundennachweis, auch [allein ohne
Beschäftigte](einrichtung.md#betrieb-ohne-beschaftigte).
</div>
<div markdown>
**📦 Wer aus einem anderen Tool kommt**

Der [Umzug](umzug.md) übernimmt Zeiten, Abwesenheiten, Schichten, Kunden und Aufträge als Datei oder über die API.
</div>
</div>

<div class="showcase-center" markdown>

## In drei Schritten installiert

</div>

<div class="showcase-cards" markdown>
<div markdown>
**1. Zwei Dateien holen**

`compose.yaml` und `soll.env` in einen Ordner auf einem Rechner mit Docker oder Podman.
</div>
<div markdown>
**2. Schlüssel und Adresse eintragen**

`SOLL_SECRET_KEY` und `SOLL_URL` in `soll.env`, dann `docker compose up -d`.
</div>
<div markdown>
**3. Betrieb einrichten**

Beim ersten Aufruf legst du ein Konto an, die [Einrichtung](einrichtung.md) fragt den Rest.
</div>
</div>

```sh
mkdir soll && cd soll
curl -fsSLO https://raw.githubusercontent.com/Speicherstadt/soll/main/deploy/compose.yaml
curl -fsSL -o soll.env https://raw.githubusercontent.com/Speicherstadt/soll/main/deploy/soll.env.example
```

<p class="showcase-hinweis">Das Image kommt von Docker Hub. Alles Weitere (HTTPS, Podman, Sicherung) unter <a href="installation.html">Installation</a>.</p>

<div class="showcase-hero" markdown>

## Deine Zeiterfassung. <span class="showcase-akzent">Dein Server.</span>

<p class="showcase-claim">Open Source unter AGPL-3.0, ohne Kosten pro Kopf. Du brauchst nur einen Server.</p>

[Installieren](installation.md){ .md-button .md-button--primary } [Alle Funktionen](ueberblick.md){ .md-button } [Quellcode auf GitHub](https://github.com/Speicherstadt/soll){ .md-button }

</div>
