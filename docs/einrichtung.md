---
title: "Soll einrichten"
description: >-
  Konto, Betrieb und Bundesland, vier Fragen zu den Modulen, Standorte, Arbeitszeitmodelle und Mitarbeiter: so
  richtest du Soll ein.
---

# Einrichtung

Beim ersten Öffnen legst du ein Konto an und kommst in den Assistenten. Er fragt nur, was dein Betrieb braucht: Als
Freelancer bist du nach einem Schritt fertig, mit Beschäftigten nach fünf.

Jeder Schritt speichert beim Klick auf **Weiter**. Du kannst aufhören und später dort weitermachen; bis alles fertig
ist, führt Soll den Inhaber immer wieder hierher.

Direkt zu: [Konto](#konto) · [1. Fragen](#1-betrieb-und-vier-fragen) · [2. Standorte](#2-standorte) ·
[3. Arbeitszeit](#3-arbeitszeit) · [4. Mitarbeiter](#4-mitarbeiter) · [5. Einladungen](#5-einladungen) ·
[Ohne Beschäftigte](#betrieb-ohne-beschaftigte)

![„Einstellungen“ des Inhabers am Desktop](assets/screenshots/einstellungen-light-desktop.png#only-light)
![„Einstellungen“ des Inhabers am Desktop](assets/screenshots/einstellungen-dark-desktop.png#only-dark)

## Konto

1. Tippe **Konto anlegen**.
2. Gib Name, E-Mail-Adresse und ein Passwort (mindestens 12 Zeichen) an.

Du wirst **Inhaber** des Betriebs, den du im ersten Schritt anlegst. Später meldest du dich mit E-Mail oder
Benutzernamen an.

## 1. Betrieb und vier Fragen

Gib Name und Bundesland an (das Bundesland bestimmt die Feiertage und ist die Vorgabe für Standorte). Dann vier Fragen,
die die [Module](anmeldung.md#module) schalten:

| Frage | Ja | Nein |
| --- | --- | --- |
| Beschäftigte? | Arbeitszeit und Abwesenheiten, fest an | nur Projektzeit |
| Schichten? | Dienstplan | kein Dienstplan |
| Abrechnen? | Projektzeit | keine Projektzeit |
| Fester Ort? | Terminal | kein Terminal |

Gemeint ist: Arbeitet ihr in Schichten oder nach Plan? Rechnet ihr Stunden mit Kunden ab? Stempelt ihr an einem festen
Ort, etwa am Eingang?

Mit Beschäftigten ist Arbeitszeit Pflicht (BAG, 13.09.2022, 1 ABR 22/21). Darunter siehst du deine Module. Ohne
Beschäftigte ist hier Schluss.

## 2. Standorte

Gib je Standort Name, Adresse und Bundesland an, mindestens einen. In Bayern, Sachsen und Thüringen gibt es
[Gemeindefeiertage](feiertage.md), etwa das Friedensfest in Augsburg. Mit Terminal steht das Tablet an einem davon.

## 3. Arbeitszeit

Übernimm die passenden Vorlagen (mindestens eine):

| Vorlage | Stunden | Lohn |
| --- | --- | --- |
| Vollzeit | 40 je Woche, Mo–Fr | Gehalt im Monat |
| Teilzeit | 20 je Woche, Mo–Fr | Stundenlohn |
| Minijob | nach Plan | Stundenlohn |

- **Wochenstunden:** `40`, `38,5` oder `19:30` (Dezimal nur, wenn ganze Minuten). Sie werden in Minuten verteilt, der
  Rest auf die ersten Tage.
- **Lohn** in Euro (`3.200,00`, `13,90`), darf leer bleiben („nicht hinterlegt“). Soll braucht ihn für Mindestlohn,
  Minijob-Grenze und steuerfreie Zuschläge. Nur Inhaber und Lohnbüro sehen ihn.
- **Urlaubstage im Jahr:** nach Vertrag, halbe möglich (`28,5`). Leer = gesetzlicher Mindesturlaub
  ([Konten](konten.md#urlaub)); beim Minijob nach Plan „nicht hinterlegt“.
- **Zuschläge (§ 3b EStG):** Sätze für Nacht (20–6 Uhr), Sonntag, Feiertag in % des Stundenlohns (`25`, `12,5`); leer =
  keiner. 0–4 Uhr ohne eigenen Satz wie Nacht, 25./26.12. und 1.5. wie Feiertag. Sie gehen an [Zuschläge](zuschlaege.md) und
  [DATEV-Export](datev.md).

!!! warning "Modelle prüfen"

    Nach der Einrichtung lässt sich ein Modell in der App nicht mehr ändern. Neue legst du über die [API](api.md) an.

## 4. Mitarbeiter

Füge eine Liste ein, lade eine CSV-Datei hoch oder trage Personen einzeln mit Name und Rolle ein. Die erste Zeile nennt
die Spalten:

```text
Name;Rolle
Tom Berger;Mitarbeiter
Lea Hansen;Mitarbeiterin
Yusuf Yılmaz;
```

- **Trennzeichen:** Semikolon, Komma oder Tabulator. Felder in Anführungszeichen dürfen es enthalten.
- **Spalten:** `Name` oder `Vorname` und `Nachname`, auch englisch; Weiteres wird überlesen.
- **Rollen:** Inhaber, Planer, Mitarbeiter, Lohnbüro, Betriebsrat, Extern, auch weiblich oder englisch. Ohne Rolle:
  Mitarbeiter. Geräte werden nicht importiert.
- **Nur eine Spalte:** Ein Komma bleibt im Namen (`Weber, Jonas`).
- **Höchstens 200** auf einmal. Unlesbare Zeilen nennt Soll mit Nummer und Grund, die übrigen übernimmt
  es. Fehlt ein Anführungszeichen, wird ab
  dort nichts übernommen.

## 5. Einladungen

1. Erstelle die [Einladungslinks](anmeldung.md#einladung-ohne-e-mail) für die ganze Liste mit einem Klick. Mehr als 200
   gehen in Teilen an den Server; was geklappt hat, bleibt.
2. Gib jeder Person ihren Link weiter, etwa im Chat.
3. Sie öffnet ihn, wählt Benutzernamen und Passwort und ist im Betrieb.

!!! warning "Die Links jetzt kopieren"

    Du siehst sie nur jetzt, Soll speichert nur ihren Hash. Jeder gilt sieben Tage und einmal. Lass die Seite offen:
    Liste und Links sind nur dort. Beim Neuladen oder Schließen fragt der Browser vorher.

- **Ohne Link:** Beim Abschließen fragt Soll nach: Links erstellen oder ohne sie abschließen.
- **Später** lädst du unter **Einstellungen › Personen** ein.

## Danach

Die Navigation zeigt nur die Bereiche deiner Module. Die Tabelle zeigt, was der Inhaber sieht:

| Betrieb (Module) | Seitenleiste |
| --- | --- |
| Freelancer (Projektzeit) | Heute, Projekte, Auswertungen, Einstellungen |
| Café (Arbeitszeit, Dienstplan) | Heute, Zeiten, Abwesenheiten, Dienstplan, Auswertungen, Einstellungen |
| SHK (Arbeitszeit, Projektzeit, Terminal) | Heute, Zeiten, Abwesenheiten, Projekte, Auswertungen, Einstellungen |
| alle | alle sieben Bereiche |

Am Handy stehen Heute, Zeiten (mit Arbeitszeit), zwei Bereiche aus Dienstplan, Abwesenheit und Projekte, dann „Mehr“.
Das Terminal ist nur eine Tablet-Ansicht.

- **Auswertungen** sehen: Inhaber und Planer (Auslastung, mit Projektzeit), alle bei [Auswertung je Person](auswertung.md#je-person) oder
  ohne Arbeitszeit ([eigene Stunden](auswertung.md#ohne-arbeitszeit)), Inhaber und Lohnbüro für den
  [Lohnexport](datev.md) (mit Arbeitszeit).
- **Module ändern:** **Einstellungen → Module** (Inhaber), wirkt sofort, Daten bleiben. Arbeitszeit bleibt an, solange
  Beschäftigte da sind.

## Betrieb ohne Beschäftigte

Antwortest du auf die erste Frage mit Nein, hast du nur die Projektzeit: kein Stempeln, keine Prüfung, keine
Abwesenheiten, kein Dienstplan, keine Erinnerungen. Als Inhaber bist du kein Arbeitnehmer, das Arbeitszeitgesetz gilt für
dich nicht (§ 2 Abs. 2 ArbZG).

1. Öffne **Projekte → Tätigkeiten** und lege eine eigene an oder blende eine der [festen](projektzeit.md#tatigkeiten)
   ein (zuerst ausgeblendet).
2. Folge dem Knopf über der Stoppuhr: erst Kunde, dann Auftrag, dann Tätigkeit.
3. Buche unter **Heute** mit der [Stoppuhr](stoppuhr.md#solo-woche).

### Die erste beschäftigte Person

Lädst du später jemanden ein (Mitarbeiter, Planer, Lohnbüro, Betriebsrat), schaltet Soll die Arbeitszeit ein, sobald die
Einladung **angenommen** wird (ebenso, wenn eine externe Person eine dieser Rollen bekommt).

- **Hinweis:** Du siehst auf jeder Seite, dass Arbeitszeit erfasst werden muss (BAG, 1 ABR 22/21; § 3 Abs. 2 Nr. 1
  ArbSchG), bis du „Verstanden“ tippst.
- **Nicht mehr abschaltbar**, solange Beschäftigte da sind. Projektzeit bleibt.
- **Externe** (etwa die Steuerberaterin) zählen nicht.
