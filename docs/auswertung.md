---
title: "Projektzeit: Auswertung und Nachweis"
description: >-
  Gebuchte Stunden je Kunde und Auftrag auswerten, als CSV oder PDF laden, den Stundennachweis unterschreiben
  lassen, Auslastung lesen.
---

# Auswertung, Stundennachweis und Auslastung

Hier siehst du, was aus den [Buchungen](stoppuhr.md) wird: die Auswertung für dich, den unterschriebenen Nachweis für
den Kunden und die Auslastung. Alles gehört zum Modul [Projektzeit](projektzeit.md).

Direkt zu: [Auswertung](#auswertung) · [Exportieren](#exportieren) · [Stundennachweis](#stundennachweis) ·
[Auslastung](#auslastung) · [Je Person](#je-person) · [Ohne Arbeitszeit](#ohne-arbeitszeit)

## Auswertung

1. Öffne **Projekte → Auswertung**. Ein Klick auf einen Auftrag unter **Aufträge** geht direkt dorthin.
2. Wähle den **Zeitraum**, vorgegeben ist der laufende Monat (höchstens ein Jahr).
3. Filtere bei Bedarf nach Kunde, Auftrag, Tätigkeit oder Stand.

Du siehst die Stunden je Kunde und Auftrag und aufgeklappt jede Buchung mit Tag, Zeit, Person, Tätigkeit, Notiz und
Stand. Die Adresse der Seite merkt sich deine Auswahl, du kannst sie als Link weitergeben.

![„Projekte → Auswertung“ am Desktop: Filter, Summen, je Kunde und Auftrag die Stunden](assets/screenshots/projekte-auswertung-light-desktop.png#only-light)
![„Projekte → Auswertung“ am Desktop: Filter, Summen, je Kunde und Auftrag die Stunden](assets/screenshots/projekte-auswertung-dark-desktop.png#only-dark)

- **Stand:** **offen**, **im Nachweis** (unterschrieben) oder **abgerechnet**.
- **Zählt:** der Arbeitstag der Buchung. Eine laufende Buchung erst, wenn sie gestoppt ist.
- **Ordnung:** Kunde, Auftrag, Buchung. Ohne Kunde oder Auftrag steht „Ohne Kunde“ oder „Ohne Auftrag“.
- **Am Handy** sind die Filter zugeklappt. „Filter zurücksetzen“ lässt den Zeitraum stehen.

### Geld { #geld }

Beträge sehen nur Inhaber und Planer.

- **Satz:** wie beim [Budget](projektzeit.md#budgets). Abgerechnete Buchungen mit ihrem damaligen Satz, die übrigen mit
  dem Satz ihres Arbeitstags.
- **Kein Satz:** „nicht hinterlegt“, auch an jeder Summe, der ein Betrag fehlt.
- **Interne Zeit** (ohne Auftrag oder nicht abrechenbar) hat keinen Betrag, solange sie nicht abgerechnet ist. Ihr
  Stand kann trotzdem **offen** sein.
- **Summen:** die Gesamtsumme und die Summe **offen**, also alles noch nicht Abgerechnete, auch was im Nachweis steht.

### Diagramm

Unter den Summen zeigt ein Balken je Tag die Stunden, abrechenbar und intern übereinander. Bei mehr als 31 Tagen ist es
ein Balken je Woche ab Montag. „Werte als Tabelle“ zeigt dieselben Zahlen als Text. Geld und Personen stehen nicht darin.

Enthält die Auswahl Buchungen anderer, erscheint das Diagramm nur, wenn die [Auswertung je Person](#je-person)
eingeschaltet ist: Bucht nur eine Person auf einen Auftrag, wäre es ihr Verlauf (§ 87 Abs. 1 Nr. 6 BetrVG). Sind alle
Buchungen deine eigenen, siehst du es immer.

### Wer was sieht

- **Inhaber und Planer** sehen die Buchungen aller, mit Namen. Nach Personen filtern und eine Tabelle mit Stunden und
  Betrag je Person sehen sie nur mit eingeschalteter [Auswertung je Person](#je-person).
- **Alle anderen** sehen nur ihre eigenen Buchungen, ohne Geld.

## Exportieren

- **CSV:** genau die gefilterten Buchungen, eine Zeile je Buchung, ohne Summen. Inhaber und Planer bekommen Satz und
  Betrag in Euro (mit Komma) dazu. Spalten: Datum, Beginn, Ende, Kunde und Kundennummer, Auftrag und Auftragsnummer,
  Tätigkeit, abrechenbar (ohne Auftrag immer „nein“), Person, Dauer in Minuten, Notiz, Stand. Ohne Betrag bleibt die Zelle leer. Format wie die anderen Exporte (für Excel geeignet).
- **Stundenzettel (PDF):** für genau einen Kunden. Er nennt Betrieb, Kunde und Zeitraum, je Auftrag die Buchungen und
  Summen. Er hat keine Nummer, Unterschrift oder Prüfsumme und keine Beträge (die Rechnung schreibt
  [Haben](haben.md)). Er ist auf Deutsch.

## Stundennachweis

Der Stundennachweis (Regiebericht) ist die Liste, die dein Kunde auf dem Handy unterschreibt.

1. Öffne **Projekte → Nachweise** und wähle Auftrag und Tage (höchstens ein Jahr).
2. Ergänze bei Bedarf eine **Bemerkung**, etwa für Material.
3. Zeige dem Kunden die Liste. Er trägt seinen Namen ein und unterschreibt mit Finger, Stift oder Maus.
4. Lade das PDF herunter oder teile es vom Handy (Mail, Messenger). Es gibt keinen öffentlichen Link.

- **Was drinsteht:** die beendeten Buchungen, die noch in keinem unterschriebenen Nachweis stehen: Tag, Person, Zeit,
  Tätigkeit, Minuten, Notiz und Summe. Kein Geld.
- **Wessen Buchungen:** Mitarbeiter nur ihre eigenen, Inhaber und Planer die aller oder einer Person.
- **Danach gesperrt:** Unterschriebene Buchungen kannst du nicht mehr ändern oder löschen, abrechnen schon. Eine Buchung
  steht in höchstens einem Nachweis.
- **Geändert:** Ändert sich nach der Vorschau eine Buchung, kommt eine dazu oder fällt eine
  weg, lehnt Soll die Unterschrift ab. Der Kunde sieht die neue Liste und unterschreibt noch einmal.
- **Unveränderlich:** Nachweise sind fortlaufend nummeriert. Das PDF trägt eine Prüfsumme, die auch in der
  [Audit-Kette](audit-kette.md) steht. Wer später daran ändert, fällt auf.
- **Datenschutz:** Von der Unterschrift speichert Soll nur die Form, nicht Zeit, Druck oder Tempo der Striche.
- **Sprache:** Deutsch. Zeichen außerhalb der Standardschrift erscheinen ohne Akzent oder als „?“.
- **Zur Rechnung:** [Haben](haben.md) nennt die Nummer im Text jeder Leistung. Das PDF hängst du in Haben selbst an die
  Rechnung.

## Auslastung

Unter **Auswertungen** siehst du, wie sich die gestempelte Arbeitszeit eines Monats auf Aufträge verteilt (nur mit
Modul Arbeitszeit).

| Wert | Was zählt |
| --- | --- |
| Anwesend | gestempelte Zeit ohne Pausen; eine Nachtschicht zählt am Tag ihres Beginns |
| Abrechenbar | auf einem Auftrag mit abrechenbarer Tätigkeit |
| Intern | alles andere Gebuchte |
| Ohne Buchung | anwesend, aber nicht gebucht (je Person nie unter null) |
| Anteil abrechenbar | abrechenbar von anwesend, in Prozent |

- **Laufender Monat:** Laufende Buchungen und offene Schichten zählen bis jetzt.
- **Alter Monat:** Buchungen erst, wenn sie gestoppt sind; offene Schichten nur bis zum letzten Gehen oder Pausenbeginn.
  So ändern sich die Zahlen nicht mehr.

### Für das Team { #je-team }

Inhaber und Planer sehen die Summe des Teams, auch mit Personen, die inzwischen gegangen sind. Damit niemand einzeln
erkennbar wird (§ 87 Abs. 1 Nr. 6 BetrVG, Art. 5 Abs. 1 lit. c DSGVO), gilt:

- **Mindestens drei Personen.** Sonst zeigt Soll keine Zahlen.
- **Nur abgelaufene Monate.** Im laufenden Monat verriete der Vergleich zweier Abrufe, was eine Person gerade tat.
- **Keine Tage, keine Namen.**

Andere Rollen sehen das Team nicht. Den Menüpunkt **Auswertungen** haben sie nur, wenn die Auswertung je Person
eingeschaltet ist (das Lohnbüro auch für den [Lohnexport](datev.md)).

### Je Person { #je-person }

Zahlen je Person können Leistung überwachen. Deshalb ist diese Auswertung **aus**.

1. Hat der Betrieb einen Betriebsrat, holt der Inhaber zuerst dessen Zustimmung (§ 87 Abs. 1 Nr. 6 BetrVG,
   [Regel R-30](regeln.md)).
2. Dann schaltet er sie unter **Auswertungen** ein.

Solange sie an ist:

- Inhaber und Planer sehen die Zahlen jeder Person, auch im laufenden Monat, und in der Auswertung Filter, Summen und
  Verlauf je Person.
- Jede Person sieht unter **Auswertungen** ihre eigenen.
- Auf jeder Seite steht für alle: „Auswertung je Person ist eingeschaltet seit …“.

Ist sie aus, zeigt Soll niemandem Zahlen je Person, auch nicht die eigenen. Jedes Ein- und Ausschalten steht in der
[Audit-Kette](audit-kette.md). Erneutes Einschalten lässt das erste Datum stehen.

## Ohne Arbeitszeit { #ohne-arbeitszeit }

Ohne Modul Arbeitszeit (etwa als Freelancer) gibt es keine gestempelte Zeit. Unter **Auswertungen** stehen dann deine
**gebuchten Stunden** je Monat: gebucht, abrechenbar, intern und der Anteil abrechenbar von gebucht. Monat und
laufende Stoppuhr zählen wie bei der Auslastung.

- **Nur du selbst:** Jede Person sieht nur sich, deshalb gibt es weder Mindestgröße noch Schalter. Die Zahlen von
  Externen siehst du hier nicht.
- **Externe auswerten:** Ihre Buchungen stehen in der [Auswertung](#auswertung), ohne Filter je Person. Inhaber und Planer finden
  ihre Stunden im [Stundennachweis](#stundennachweis) (auf eine Person beschränkbar) und in der CSV.
- **Arbeitszeit wieder an** (auch durch die erste beschäftigte Person): Die Auswertung je Person ist dann aus. Der
  Inhaber entscheidet neu.
