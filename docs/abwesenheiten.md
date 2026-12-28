---
title: "Urlaub und Krankmeldung erfassen"
description: >-
  Urlaub beantragen und freigeben, krank melden ohne Diagnose mit Frist und eAU-Erinnerung, Kinderkrankentage
  und wer „krank“ sieht.
---

# Abwesenheiten

Unter **Abwesenheiten** beantragst du Urlaub, meldest dich krank und siehst deinen Resturlaub. Inhaber und Planer geben
frei. Die Funktion gehört zum Modul Arbeitszeit, jede Änderung steht in der [Audit-Kette](audit-kette.md).

Direkt zu: [Urlaub beantragen](#urlaub-beantragen) · [Krank melden](#krank-melden) · [Konten](#konten) ·
[Wer sieht „krank“](#wer-sieht-krank) · [Teamkalender](#teamkalender)

![„Abwesenheiten“ am Desktop: Resturlaub, Überstunden und Anträge](assets/screenshots/abwesenheiten-light-desktop.png#only-light)
![„Abwesenheiten“ am Desktop: Resturlaub, Überstunden und Anträge](assets/screenshots/abwesenheiten-dark-desktop.png#only-dark)

| Art | So entsteht sie | Gutschrift im Ist |
| --- | --- | --- |
| Urlaub | Antrag mit Freigabe | das Soll des Tags; Urlaubstag nur an Tagen mit Soll |
| Sonderurlaub | Antrag mit Freigabe | das Soll des Tags |
| Überstundenabbau | Antrag mit Freigabe | nichts, das Überstundenkonto bezahlt den Tag |
| Krank | Krankmeldung, gilt sofort | das Soll des Tags |
| Kind krank | Krankmeldung, gilt sofort | das Soll des Tags (unbezahlt, aber entschuldigt) |

Wie gerechnet wird, steht unter [Soll, Ist und Konten](konten.md#abwesenheiten).

## Urlaub beantragen

1. Öffne **Abwesenheiten** und stelle den Antrag: Art, erster und letzter Tag (beide dürfen halb sein).
2. Schicke ihn ab. Soll sagt dir, wie viele Urlaubstage er kostet. Wochenenden, Feiertage und freie Tage zählen nicht.
3. Inhaber und Planer bekommen eine Mail und geben frei oder lehnen ab (mit Grund). Du bekommst eine Mail.

| Was passiert | Wer | Ergebnis |
| --- | --- | --- |
| Zurückziehen | du, solange nicht entschieden ist | „zurückgezogen“ |
| Stornieren | Inhaber (Planer nur selbst freigegebenen), mit Grund, nur genehmigter Urlaub | „storniert“, du bekommst eine Mail mit Grund |

- **Überschneidung:** Für Tage mit Antrag oder Abwesenheit geht kein neuer Antrag. Ausnahme: Krankheit im Urlaub.
- **Offene Krankheit:** Sie zählt bis heute und blockiert keinen späteren freien Tag. Ein später liegender, genehmigter
  freier Tag verhindert auch die Krankmeldung nicht. An diesem Tag zählt der freie Tag
  (bei halbem Tag die andere Hälfte als krank), auch wenn das Krankheitsende später eingetragen wird. Nur ein offener
  Antrag blockiert das Ende, bis du ihn zurückziehst.
- **Dienstplan:** Der Antrag nennt deine veröffentlichten Schichten im Zeitraum. Entwürfe sehen nur Inhaber und Planer.
- **Meine Abwesenheiten** zeigt dieses Jahr und alles Spätere, auch Urlaub im Januar, den du im Dezember beantragt hast.

## Krank melden

1. Tippe **Ab heute krank melden**, für dich oder für ein Kind.
2. Trage den letzten Krankheitstag ein, sobald er feststeht. Offen lassen geht auch; eintragen kann ihn auch der Betrieb.

Soll fragt **keine Diagnose** ab und niemand lädt eine Bescheinigung hoch (Art. 9 DSGVO).

- **Versehen?** Stornieren können Inhaber und Lohnbüro, mit Grund.
- **Mails:** Inhaber und Lohnbüro erfahren Art und Fälligkeit der Bescheinigung, Planer nur „abwesend“.
- **Schichten** bleiben im Plan bei dir. Wer plant, besetzt sie neu.
- **Offene Schichten in den Mails** (mit Modul Dienstplan): ab heute bis zum letzten Krankheitstag, bei offenem Ende bis
  zur Fälligkeit der Bescheinigung.
- **Entwürfe:** Inhaber und Planer sehen sie in den Mails mit „(Entwurf)“, das Lohnbüro nur veröffentlichte Schichten.

### Bescheinigung ab dem vierten Tag

Bist du länger als drei Kalendertage krank, braucht der Betrieb eine ärztliche Bescheinigung, spätestens am folgenden
Arbeitstag (§ 5 Abs. 1 Satz 2 EntgFG). Verlangt der Betrieb sie früher, stellt er das unter **Einstellungen →
Bescheinigung bei Krankheit** ein: ab dem 1., 2. oder 3. Tag (Satz 3). [Regel R-27](regeln.md#r-27-bescheinigung-ab-dem-vierten-tag-eau).

| Krank | Einstellung | Fällig |
| --- | --- | --- |
| Mo bis Mi | gesetzlich (4. Tag) | keine |
| Mo bis Do | gesetzlich | Do |
| Fr bis Mo | gesetzlich | Mo (erster Arbeitstag ab dem 4. Tag) |
| Mo bis Do, Do ist Feiertag | gesetzlich | Fr |
| Mo | ab dem 1. Tag | Mo |

Arbeitstag ist ein Tag mit Soll in deinem Modell, also kein Feiertag und kein freier Tag. Ohne Modell Montag bis
Freitag.

**Gesetzlich versichert?** Dann schickt die Praxis die Krankschreibung an die Kasse, und der Betrieb ruft die **eAU**
über sein Lohnprogramm ab (§ 5 Abs. 1a EntgFG, § 109 SGB IV).

- **Du** siehst, wann die Bescheinigung fällig ist, „heute fällig“ oder „fällig seit …“.
- **Inhaber und Lohnbüro** sehen ab der Fälligkeit „eAU über dein Lohnprogramm abrufen“, bis sie als vorliegend
  markiert ist.
- **Markieren** dürfen du, Inhaber und Lohnbüro: „Bescheinigung liegt vor“, als eAU oder auf Papier. Mehr wird nicht
  gespeichert.

### Krank im Urlaub

Wirst du im Urlaub krank und liegt die Bescheinigung vor, zählen die Tage nicht als Urlaub (§ 9 BUrlG). Ohne
Bescheinigung bleiben sie Urlaub, und der Monat meldet „Bescheinigung fehlt“ (R-24). Das gilt nur für dich, nicht für
„Kind krank“.

## Kinderkrankentage

Soll zählt die Arbeitstage mit „Kind krank“ je Kind und Jahr gegen den Anspruch auf Krankengeld (§ 45 Abs. 2 und 2a SGB V; 2026: 15 Tage je
Kind). Ist er erreicht, steht ein Hinweis da: Der Betrieb muss nicht ablehnen, aber das Krankengeld endet.

- **Vom Kind** speichert Soll nur eine Nummer.
- **Alleinerziehende:** weiß Soll noch nicht; es zählt der Wert für zwei Eltern.
- **Jahr ohne Wert:** „nicht hinterlegt“ ([Jahreswerte](jahreswerte.md)).

## Konten

Oben auf der Seite stehen dein **Resturlaub** und deine **Überstunden**.

- **Resturlaub:** Urlaub jedes Jahres (auch Teil- und Zusatzurlaub, [Urlaub](konten.md#urlaub)) minus genommenen
  Urlaub, mit Übertrag und Verfall ([Konten](konten.md)). Künftiger genehmigter steht als „davon genehmigt“. Je Jahr
  steht da, wann der Rest verfällt oder dass der Hinweis noch fällig ist.
- **Überstunden:** Ist minus Soll aller abgeschlossenen Monate plus Anpassungen. Noch offene Monate nennt Soll, statt
  zu schätzen.
- **Nicht hinterlegt:** wenn ein Wert fehlt oder ein Monat [gelöscht](monatsabschluss.md#aufbewahrung-und-aussonderung)
  wurde.

**Resturlaub fehlt?** Darunter steht, was der Inhaber nachtragen muss: ein Arbeitszeitmodell, eines, das früh genug gilt,
oder eines mit Arbeitstagen.

- **Ab wann:** ab dem ersten Tag der Beschäftigung. Begann sie vor dem ersten Jahr des Kontos, ab dem 1. Januar dieses
  Jahres (auch wenn der Stichtag mitten im Jahr liegt).
- **Rückwirkend:** Ordnet der Inhaber unter **Zeiten** ein Modell zu, gilt es ab heute. Rückwirkend geht es nur über die [API](api.md).

**Konten anderer:** Inhaber, Planer und Lohnbüro wählen die Person unter „Konten von“. Eine Liste aller gibt es nicht
(§ 87 Abs. 1 Nr. 6 BetrVG). Planer sehen nur Resturlaub (oder warum er fehlt) und Überstundensaldo, denn die Tage je
Jahr oder Monate verrieten Krankheit (§ 9 BUrlG) oder Auszahlungen.

### Vor dem Urlaubsverfall hinweisen { #hinweis-auf-verfall }

Urlaub verfällt nur, wenn der Betrieb die Person rechtzeitig und konkret darauf hingewiesen hat (§ 7 Abs. 3 BUrlG; EuGH
C-684/16; BAG, 19.02.2019, 9 AZR 541/15 und 9 AZR 423/16). Soll verlangt den Hinweis bis 31. Dezember für Urlaub, der
zum 31. März verfällt.

1. Der Betrieb gibt der Person den Hinweis (mit offenen Tagen und Verfallsdatum).
2. Der Inhaber hält unter **Hinweis auf Verfall festhalten** den Tag fest: heute oder, für Papier, früher. Nicht in der
   Zukunft, nicht vor dem Eintritt und nicht vor Beginn des Kontos.

Soll speichert, was der Hinweis nannte, und zeigt es der Person.

| Hinweis | Folge |
| --- | --- |
| bis 31. Dezember | Rest verfällt am 31. März des Folgejahres |
| später | Rest verfällt erst am 31. März nach dem Jahr des Hinweises |
| keiner | Rest verfällt nicht |

**Teilurlaub** (§ 5 Abs. 1 Buchst. a BUrlG) geht immer ins ganze Folgejahr (§ 7 Abs. 3 Satz 4); Hinweis bis 30.
September.

### Konten von Hand anpassen { #anpassungen-von-hand }

Nur der Inhaber passt Konten an, immer mit Grund, den die Person sieht. Eine Anpassung wird nie geändert, sondern mit
einer neuen korrigiert. Eine Anpassung der Überstunden gilt einem Monat vom Eintritt
bis zum laufenden.

| Anpassung | Wofür |
| --- | --- |
| Überstunden zu Beginn | Saldo beim Start; einmal, vor dem ersten abgeschlossenen Monat. Ein früherer Monat, der erst danach abgeschlossen wird, zählt nicht. |
| Überstunden ausgezahlt | abgezogen; vertippt? Gleiche Stunden mit Minus für denselben Monat. |
| Überstunden korrigiert | Korrektur mit Plus oder Minus |
| Resturlaub zum Stichtag | offener Urlaub am Ersten eines Monats ([Salden zum Stichtag](konten.md#salden-zum-stichtag)) |
| Urlaub korrigiert | halbe Tage mit Vorzeichen, vom Jahr vor Kontobeginn bis nächstes Jahr |

## Wer sieht „krank“ { #wer-sieht-krank }

„Krank“ und „Kind krank“ sind Gesundheitsdaten (Art. 9 DSGVO).

| Wer | sieht |
| --- | --- |
| du selbst | Art, Bescheinigung und Kind |
| Inhaber, Lohnbüro | Art, Bescheinigung und eAU-Erinnerung (für die Lohnfortzahlung) |
| Planer und andere | fremde entschiedene oder zurückgezogene Abwesenheiten nur als „abwesend“, auch Urlaub |
| Teamkalender und Dienstplan | für alle, auch den Inhaber, nur „abwesend“ |

**Nur „abwesend“**{ #nur-abwesend } heißt: ohne Art, Bescheinigung, Kind, Grund und Urlaubstage, ohne wer entschied.
Planer sehen die Art nur bei einem offenen Antrag, den sie entscheiden, und im Augenblick ihrer Entscheidung. Ein offenes Ende steht als heute.

Wer „krank“ nicht sehen darf, liest im [Monatsabschluss](monatsabschluss.md) und auf dem Stundenzettel jede Abwesenheit
als „abwesend“, und der Hinweis „Krank im Urlaub“ fehlt.

## Teamkalender

Vier Wochen ab heute für einen Standort (blätterbar): Feiertage und wer abwesend ist, ganz oder halb. Am Computer als
Raster, am Handy als Liste.

- **Standort** bestimmt nur die Feiertage, nicht die Personen: Alle arbeiten an jedem Standort.
- **Keine Zahlen** je Person.
- **Offenes Ende** steht bis heute; in späteren Zeiträumen fehlt die Abwesenheit.
- **Stornieren** kann hier der Inhaber, der Planer nur selbst freigegebenen Urlaub.

## Abgeschlossener Monat

Genehmigte Abwesenheiten stehen im Monatsabschluss und auf dem Stundenzettel. Änderungen, die einen abgeschlossenen
Monat treffen, lehnt Soll ab (Antrag, Freigabe, Storno, neues Ende, Bescheinigung für Krankheit im Urlaub). Korrigiert
wird per [Gegeneintrag](monatsabschluss.md#korrektur-als-gegeneintrag).

Die Bescheinigung einer Krankheit außerhalb des Urlaubs kannst du auch danach markieren.
