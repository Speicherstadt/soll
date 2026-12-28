---
title: "Projektzeit: Auswertung und Nachweis"
description: >-
  Gebuchte Stunden je Kunde und Auftrag auswerten, als CSV oder PDF laden, den Stundennachweis unterschreiben
  lassen, Auslastung lesen.
---

# Auswertung, Stundennachweis und Auslastung

Hier steht, was aus den [Buchungen](stoppuhr.md) wird: die Auswertung für den Betrieb, der unterschriebene Nachweis für
den Kunden und die Auslastung. Alles gehört zum Modul [Projektzeit](projektzeit.md).

## Auswertung

Unter **Projekte → Auswertung** steht, was in einem Zeitraum gebucht wurde: je Kunde und Auftrag die
Stunden, aufgeklappt jede Buchung mit Tag, Zeit, Person, Tätigkeit, Notiz und Stand. Ein Klick auf
den Namen eines Auftrags unter **Aufträge** öffnet die Auswertung für diesen Auftrag. Was sie zeigt,
steht in der Adresse; ein Link oder ein Neuladen zeigt dieselbe Auswahl.

![„Projekte → Auswertung“ am Desktop: Filter, Summen, je Kunde und Auftrag die Stunden](assets/screenshots/projekte-auswertung-light-desktop.png#only-light)
![„Projekte → Auswertung“ am Desktop: Filter, Summen, je Kunde und Auftrag die Stunden](assets/screenshots/projekte-auswertung-dark-desktop.png#only-dark)

- **Zeitraum.** Vorgabe ist der laufende Monat, mit zurück und vor; Von und Bis lassen sich frei wählen, höchstens ein
  Jahr wie beim [Stundennachweis](#stundennachweis). Es zählt der Arbeitstag der Buchung.

    Eine laufende Buchung zählt erst, wenn sie gestoppt ist, wie beim Stundennachweis.
- **Filter.** Kunde, Auftrag, Tätigkeit und Stand; „Filter zurücksetzen“ nimmt alle zurück und lässt den Zeitraum. Am
  Handy sind die Filter zugeklappt, damit die Summen ohne Blättern zu sehen sind.

    Die Gliederung ist fest: Kunde, Auftrag, Buchung; Buchungen ohne Kunde stehen unter „Ohne Kunde“, ohne Auftrag
    unter „Ohne Auftrag“.
- **Stand.** Jede Buchung ist **offen**, **im Nachweis** (sie steht in einem unterschriebenen
  Stundennachweis) oder **abgerechnet**.
- **Geld.** Inhaber und Planer sehen je Buchung den Betrag, wie im [Budget](projektzeit.md#budgets): eine abgerechnete
  Buchung mit dem Satz, mit dem sie abgerechnet wurde, die übrigen mit dem Satz, der an ihrem Arbeitstag gilt.
    - Ohne passenden Satz steht „nicht hinterlegt“.
    - Interne Zeit, also eine Buchung ohne Auftrag oder mit einer Tätigkeit, die der Betrieb nicht abrechnet, hat
      keinen Betrag, solange sie nicht abgerechnet ist; ihr Stand kann trotzdem **offen** sein.
    - Dazu kommen die Summe und die Summe **offen**: die Beträge aller Buchungen, die noch nicht abgerechnet sind,
      auch was schon im Nachweis steht.
    - Fehlt einer Buchung der Satz, steht „nicht hinterlegt“ auch an jeder Summe, der ihr Betrag fehlt.
- **Verlauf.** Unter den Summen steht ein Balken je Tag mit den gebuchten Stunden der Auswahl, abrechenbar und intern
  wie in der [Auslastung](#auslastung) gestapelt; ist der Zeitraum länger als 31 Tage, ein Balken je Woche ab Montag.
    - Die Balken ergeben zusammen die Stundensumme, ein Tag ohne Buchung bleibt leer.
    - „Werte als Tabelle“ zeigt dieselben Zahlen als Text.
    - Geld und Personen stehen nicht im Diagramm.
    - Über Buchungen anderer erscheint es nur, solange die [Auswertung je Person](#je-person) eingeschaltet ist: Bucht
      nur eine Person auf einen Auftrag, wäre es ihr Verlauf (§ 87 Abs. 1 Nr. 6 BetrVG).
    - Sind alle Buchungen der Auswahl die eigenen, wie im Solo-Betrieb, erscheint es immer.
- **Wer was sieht.** Inhaber und Planer sehen die Buchungen aller Personen, mit Namen je Buchung wie im Nachweis.
    - Nach einer Person filtern können sie nur, solange die [Auswertung je Person](#je-person) eingeschaltet ist (§ 87
      Abs. 1 Nr. 6 BetrVG); sonst lehnt der Server ab (`403 auswertung_aus`).
    - Nur dann steht unter den Summen auch eine Tabelle mit Stunden und Betrag je Person.
    - Alle anderen sehen nur ihre eigenen Buchungen, ohne Geld.

**CSV** enthält genau die gefilterten Buchungen, eine Zeile je Buchung, ohne Summenzeile, im Format
der anderen Exporte (Semikolon, UTF-8 mit BOM, CRLF): Datum, Beginn, Ende, Kunde, Kundennummer,
Auftrag, Auftragsnummer, Tätigkeit, abrechenbar (ohne Auftrag immer „nein“), Person, Dauer in ganzen Minuten, Notiz und Stand,
für Inhaber und Planer dazu Satz und Betrag in Euro mit Komma (`85,00`); ohne Betrag bleibt die Zelle
leer.

Der **Stundenzettel** als PDF ist für einen Kunden: Er geht nur, wenn genau ein Kunde gewählt ist. Er nennt Betrieb,
Kunde und Zeitraum, je Auftrag die Buchungen mit Tag, Person, Zeit, Dauer, Tätigkeit und Notiz und ihre Summe, am Ende
die Summe aller.

Anders als der Nachweis hat er keine Nummer, keine Unterschrift und keine Prüfsumme, und wie der Nachweis keine
Beträge: Die Rechnung schreibt [Haben](haben.md). Er ist auf Deutsch; dieselbe Auswahl ergibt dieselbe Datei.

## Stundennachweis

Unter **Projekte → Nachweise** entsteht der Stundennachweis (Regiebericht): Der Monteur wählt den
Auftrag und die Tage, zeigt dem Kunden auf dem Handy die Buchungen und lässt ihn unterschreiben.

- **Was drinsteht.** Die beendeten Buchungen auf dem Auftrag, deren Arbeitstag in der Spanne liegt (höchstens ein
  Jahr) und die noch in keinem unterschriebenen Nachweis stehen: je Zeile Tag, Person, Beginn und Ende, Tätigkeit,
  ganze Minuten und Notiz, dazu die Summe und eine freie **Bemerkung** für Material und Hinweise.
    - Geld steht nicht darin: Stundensätze sehen nur Inhaber und Planer, und die Rechnung schreibt die Buchhaltung.
    - Eine laufende Buchung zählt erst, wenn sie gestoppt ist.
- **Wessen Buchungen.** Mitarbeiter machen Nachweise aus ihren eigenen Buchungen, Inhaber und Planer
  aus denen aller Personen oder einer.
- **Die Unterschrift.** Der Kunde trägt seinen Namen ein und zeichnet mit dem Finger, einem Stift oder der Maus in das
  Feld.
    - Soll speichert nur die Form, als Linienzug ganzer Zahlen auf einer Fläche von 600 × 200, gleich wie groß der
      Bildschirm ist; Zeit, Druck und Tempo der Striche nicht.
    - Die Zeit der Unterschrift nimmt der Server.
- **Eingefroren.** Einen Nachweis gibt es nur unterschrieben.
    - Er hält seinen Inhalt fest, wie der Kunde ihn gesehen hat (auch Namen von Personen und Tätigkeiten), und sperrt
      seine Buchungen: Ändern und Löschen lehnt der Server ab (`409 unterschrieben`), abrechnen geht weiter.
    - Eine Buchung steht in höchstens einem Nachweis, auch wenn zwei Handys zugleich unterschreiben lassen.
    - Hat sich zwischen Vorschau und Unterschrift eine Buchung geändert, ist eine dazugekommen oder weggefallen, lehnt
      der Server die Unterschrift ab (`409 abweichung`); der Kunde sieht die neue Liste und unterschreibt noch einmal.
- **Nummer und Prüfsumme.** Nachweise sind je Betrieb fortlaufend nummeriert. Das PDF trägt die Unterschrift als
  Zeichnung und den SHA-256 seines Inhalts; derselbe Inhalt ergibt dieselbe Datei.

    Der Hash steht auch im Glied der [Audit-Kette](audit-kette.md), das den Nachweis schreibt: Ändert später jemand
    den gespeicherten Nachweis, passt er nicht mehr zu dem PDF, das der Kunde hat.
- **An den Kunden.** Das PDF lädt man herunter oder teilt es vom Handy aus (Mail, Messenger), ohne öffentlichen Link.

    Die [Übergabe an Haben](haben.md) nennt die Nummer des Nachweises im Text jeder Leistung; das PDF hängt man in
    Haben selbst an die Rechnung, weil die API von Haben keine Anlagen annimmt.

Den Nachweis gibt es auf Deutsch wie den Stundenzettel; ein Buchstabe außerhalb der Standardschrift
wird ohne Akzent oder als „?“ geschrieben.

## Auslastung

Unter **Auswertungen** zeigt Soll in einem Betrieb mit dem Modul Arbeitszeit, wie sich die gestempelte
Arbeitszeit eines Monats auf die gebuchte Projektzeit verteilt:

| Wert | Was zählt |
| --- | --- |
| Anwesend | die gestempelte Arbeitszeit ohne Pausen (§ 2 Abs. 1 ArbZG), je Arbeitstag so gezählt wie unter **Heute**; eine Nachtschicht gehört zum Tag ihres Beginns |
| Abrechenbar | Buchungen auf einem Auftrag mit einer Tätigkeit, die der Betrieb abrechnet |
| Intern | alle anderen Buchungen: ohne Auftrag oder mit einer Tätigkeit, die der Betrieb nicht abrechnet |
| Ohne Buchung | anwesend, aber nicht gebucht, je Person nie unter null |
| Anteil abrechenbar | abrechenbar von anwesend, in ganzen Prozent (kaufmännisch gerundet) |

Eine Buchung zählt im Monat ihres Arbeitstags. Eine laufende Buchung und eine Schicht ohne Gehen zählen bis jetzt,
solange ihr Monat läuft.

In einem abgelaufenen Monat zählt eine Buchung erst, wenn sie gestoppt ist, und von einer offenen Schicht nur, was bis
zum letzten Gehen oder Pausenbeginn gestempelt ist; so ändern sich seine Zahlen zwischen zwei Abrufen nicht. Alles in
ganzen Minuten.

### Je Team

Inhaber und Planer sehen die Auslastung des **Teams**: aller Personen mit gestempelter oder
gebuchter Zeit im Monat, auch wer den Betrieb inzwischen verlassen hat. Damit niemand einzeln
erkennbar wird (§ 87 Abs. 1 Nr. 6 BetrVG, Art. 5 Abs. 1 lit. c DSGVO), gilt:

- **Mindestens drei Personen.** Bei weniger nennt Soll keine Zahlen, nur dass die Gruppe zu klein
  ist.
- **Nur abgelaufene Monate.** In einem laufenden Monat zeigte der Unterschied zwischen zwei Abrufen,
  was eine einzelne Person in der Zwischenzeit gestempelt oder gebucht hat.
- **Keine Tage, keine Namen.** Das Team ist eine Summe über den ganzen Monat.

Andere Rollen sehen die Auslastung des Teams nicht. Der Menüpunkt **Auswertungen** steht bei ihnen
erst, wenn die Auswertung je Person eingeschaltet ist, oder beim Lohnbüro wegen des
[Lohnexports](datev.md).

### Je Person

Eine Auswertung je Person ist eine technische Einrichtung, die Leistung überwachen kann. Sie ist deshalb **aus**, bis
der Inhaber sie unter **Auswertungen** einschaltet; hat der Betrieb einen Betriebsrat, erst mit seiner Zustimmung (§
87 Abs. 1 Nr. 6 BetrVG, [Regel R-30](regeln.md)).

Soll schreibt jedes Ein- und Ausschalten mit Person und Zeitpunkt in die [Audit-Kette](audit-kette.md); schaltet der
Inhaber sie erneut ein, bleibt der erste Zeitpunkt.

Solange sie an ist,

- sehen Inhaber und Planer die Zahlen jeder Person, auch für den laufenden Monat;
- sehen Inhaber und Planer in der [Auswertung](#auswertung) Filter und Summen je Person und den Verlauf
  der Stunden über Buchungen anderer;
- sieht jede Person unter **Auswertungen** ihre eigenen;
- steht auf jeder Seite der App für alle: „Auswertung je Person ist eingeschaltet seit …“ mit der
  Norm.

Solange sie aus ist, lehnt der Server jede Zahl je Person ab (`403 auswertung_aus`), auch die
eigenen.

### Ohne Arbeitszeit

Ein Betrieb ohne Modul Arbeitszeit, etwa ein Freelancer, hat keine gestempelte Zeit, gegen die eine
Auslastung rechnen könnte. Dort stehen unter **Auswertungen** die eigenen **gebuchten Stunden** eines
Monats, zuerst des laufenden:

| Wert | Was zählt |
| --- | --- |
| Gebucht | alle eigenen Buchungen des Monats |
| Abrechenbar, Intern | wie in der Auslastung |
| Anteil abrechenbar | abrechenbar von gebucht, in ganzen Prozent (kaufmännisch gerundet) |

Der Monat einer Buchung und die laufende Stoppuhr zählen wie in der Auslastung. Mindestgröße, Schalter und Hinweis
gibt es hier nicht, denn jede Person sieht nur sich selbst: Bucht auch eine externe Person, sieht der Inhaber hier
weder ihre Zahlen noch eine Summe mit ihr.

Ihre Buchungen stehen weiter in der [Auswertung](#auswertung) der Projekte, dort aber ohne Filter und Summen je
Person. Die Stunden einer externen Person stehen im [Stundennachweis](#stundennachweis), der sich auf eine Person
beschränken lässt, und in der CSV der Auswertung mit ihrem Namen in der Spalte Person.

War die Auswertung je Person eingeschaltet, bevor der Betrieb die Arbeitszeit abschaltet, ruht sie. Geht
die Arbeitszeit wieder an, auch weil die erste beschäftigte Person dazukommt, ist sie aus: Der Inhaber
entscheidet neu (§ 87 Abs. 1 Nr. 6 BetrVG). Soll schreibt das mit dem Modul in die
[Audit-Kette](audit-kette.md).
