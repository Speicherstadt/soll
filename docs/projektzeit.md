---
title: "Projektzeit: Kunden, Aufträge, Sätze"
description: >-
  Kunden, Aufträge, Tätigkeiten, Stundensätze und Budgets im Modul Projektzeit von Soll: wer was sieht und
  welcher Satz gilt.
---

# Projektzeit: Kunden, Aufträge und Stundensätze

Unter **Projekte** legt der Betrieb an, worauf seine Leute Zeit buchen: Kunden, Aufträge und Tätigkeiten, dazu die
Stundensätze. Der Bereich gehört zum Modul Projektzeit; ist es aus, fehlt er in der Navigation, und der Server lehnt
jede seiner Routen ab (`403 modul_aus`). Die Daten bleiben dabei erhalten.

Gebucht wird mit der [Stoppuhr](stoppuhr.md) unter **Heute**. Danach folgen [Auswertung, Stundennachweis und
Auslastung](auswertung.md) und die [Übergabe an Haben](haben.md).

![„Projekte“ am Desktop: Kunden und Aufträge](assets/screenshots/projekte-light-desktop.png#only-light)
![„Projekte“ am Desktop: Kunden und Aufträge](assets/screenshots/projekte-dark-desktop.png#only-dark)

## Wer was sieht

| Rolle | Aufträge und Tätigkeiten | Kunden | Budget in Euro | Stundensätze | Buchungen | Auswertung | Auslastung | Stundennachweise | Haben |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Inhaber, Planer | lesen und ändern | lesen und ändern | ja | lesen und ändern | alle; abrechnen | alle mit Betrag; je Person filtern, wenn eingeschaltet | Team; je Person, wenn eingeschaltet (schalten: nur Inhaber) | alle | Kunden verbinden, übergeben; Zugang: nur Inhaber |
| Mitarbeiter, Lohnbüro, Betriebsrat, Externe | lesen | lesen (über die API) | nein | nein | eigene | eigene, ohne Geld | eigene, wenn eingeschaltet | eigene | nein |
| Gerät (Terminal) | nein | nein | nein | nein | nein | nein | nein | nein | nein |

Ohne Modul Arbeitszeit gibt es keine Auslastung; dort sieht jede Rolle, auch der Inhaber, nur die
[eigenen gebuchten Stunden](auswertung.md#ohne-arbeitszeit).

Wer bucht, muss Aufträge und Tätigkeiten sehen. Geld (Budget in Euro, Stundensätze) braucht nur, wer
die Aufträge führt.

## Kunden und Aufträge

Ein **Kunde** hat einen Namen und optional eine Kundennummer. Ein **Auftrag** gehört zu genau einem
Kunden, hat einen Namen, optional eine Auftragsnummer, ein Budget und eine **Farbe**. Den Kunden
eines Auftrags ändert man nicht; für einen anderen Kunden legt man einen neuen Auftrag an.

Die Farbe macht Aufträge auf einen Blick unterscheidbar: als Punkt vor dem Namen in der Liste der Aufträge, in der
Stoppuhr und in den Buchungen. Inhaber und Planer wählen sie beim Anlegen oder in der Liste aus einer festen Palette
(Blau, Türkis, Grün, Indigo, Violett, Pink, Orange, Grau).

Jede Farbe hat einen festen Wert mit mindestens 3:1 Kontrast zu jeder Fläche, hell und dunkel; ein freier Farbwert
geht nicht. Ohne Farbe steht kein Punkt vor dem Namen. Die Farbe steht nie allein: Der Name des Auftrags steht immer
daneben.

Kunde, Auftrag und eigene Tätigkeit können eine **Kennung in einer anderen Quelle** tragen
(`externQuelle` und `externId`, nur zusammen): den Kontakt in [Haben](https://haben.app/) oder die
Zeile eines Imports. Dieselbe Kennung gibt es je Betrieb nur einmal, damit ein wiederholter Abgleich
nichts doppelt anlegt. Die Quelle schreibt man wie bei Haben (`externalSource`) in Kleinbuchstaben,
Ziffern, `.`, `-` und `_`.

## Tätigkeiten

Jeder Betrieb hat vier **feste interne Tätigkeiten**: Fahrt, Werkstatt, Lager und Schulung. Sie
gehören zu Soll, nicht zum Betrieb: Sie heißen in jeder Sprache passend, lassen sich weder umbenennen
noch löschen und sind von Anfang an nicht abrechenbar. Ob der Betrieb eine von ihnen doch abrechnet,
etwa die Fahrt zum Kunden, stellt er an der Tätigkeit ein.

Wer eine feste Tätigkeit nicht braucht, **blendet sie aus** (Inhaber und Planer, unter **Projekte →
Tätigkeiten**) und später wieder ein. Ausgeblendet fehlt sie in Stoppuhr, Nachtrag und bei neuen
Sätzen und nimmt keine neue Buchung an; alte Buchungen, Stundennachweise und Übergaben zeigen sie weiter. Ein
Betrieb, der die Einrichtung ohne Beschäftigte abschließt, startet mit allen vier ausgeblendet.

Eigene Tätigkeiten (etwa „Montage“ oder „Wartung“) legt der Betrieb an; sie sind von Anfang an
abrechenbar. In den Auswahllisten stehen sie vor den festen.

## Stundensätze

Ein Stundensatz ist ein Betrag in ganzen Cent je Stunde, gültig ab einem Tag. Er kann eine Tätigkeit, einen Auftrag
oder einen Kunden und eine Person nennen, jede Angabe auch weglassen; ein Satz ohne Angabe ist der Satz des Betriebs.
Ein Satz nennt nie Auftrag und Kunde zugleich, weil der Auftrag seinen Kunden mitbringt.

Als Person nennt ein Satz nur, wer Projektzeit bucht, kein Gerät (`422 person_unbekannt`).

Für eine Buchung gilt der **genaueste passende Satz**:

1. Tätigkeit (mit Auftrag vor ohne)
2. Auftrag
3. Kunde
4. die Person allein
5. der Satz des Betriebs

Auf jeder Stufe geht der Satz einer Person dem Satz für alle vor.

Das ist die Reihenfolge, die [Kimai](https://www.kimai.org/) für seine Sätze verwendet (Tätigkeit 5, Projekt 3, Kunde
1 Punkt, eine Person einen Punkt mehr, zuletzt der Satz der Person); Soll zählt die Angaben als Bits (Tätigkeit 8,
Auftrag 4, Kunde 2, Person 1), sodass auch Kombinationen eine eindeutige Stufe haben.

Von mehreren Sätzen derselben Stufe gilt der mit dem spätesten „gültig ab“ bis zum Tag der Buchung; ein Satz, der erst
später gilt, verdeckt keinen anderen. Passt kein Satz, heißt es „nicht hinterlegt“: Soll rät keinen Betrag.

| Beispiel (Weber Haustechnik, Auftrag „Bad Elbhof“, Sandra, Montage) | gilt |
| --- | --- |
| Satz des Betriebs 55,00 € | 55,00 €, solange nichts Genaueres da ist |
| dazu Sandra 60,00 € | 60,00 € |
| dazu Kunde Elbhof 65,00 € | 65,00 € |
| dazu Auftrag „Bad Elbhof“ für Sandra 80,00 € | 80,00 € |
| dazu Montage 85,00 € | 85,00 € |

Der Betrag einer Buchung ist Minuten × Satz ÷ 60, kaufmännisch auf den Cent gerundet (ab einem halben
Cent aufwärts), in ganzen Zahlen gerechnet (`betragCent`). Gerundet wird nur der Betrag, nie die
Arbeitszeit.

## Budgets

Ein Auftrag kann ein Budget in Stunden (gespeichert in ganzen Minuten), in Euro (in ganzen Cent) oder in beidem haben.
Ab einer Schwelle (Vorgabe 80 %, je Auftrag von 1 bis 100 %) zeigt Soll eine **Warnung**, ab 100 % heißt das Budget
**aufgebraucht**.

Verglichen wird in ganzen Zahlen (verbraucht × 100 ≥ Budget × Schwelle), ohne Brüche.

Was verbraucht ist, zählen die Buchungen der Stoppuhr: jede gebuchte Minute auf dem Auftrag (eine laufende Buchung bis
jetzt) und der Betrag der abrechenbaren Minuten, eine abgerechnete Buchung mit ihrem festgehaltenen Satz, die übrigen
mit dem Satz, der an ihrem Arbeitstag gilt. Minuten ohne Satz („nicht hinterlegt“) zählen keinen Betrag.

Die Liste der Aufträge zeigt „verbraucht von Budget“ je Budget, dazu „Warnung“ oder „aufgebraucht“; den Teil in Euro
sehen nur Inhaber und Planer.

Über den Reitern steht ein Ring mit dem Anteil aller Stundenbudgets zusammen. Er nennt auch mehr als
100 %; dann ist er voll. Er ist rot, wenn die Stunden zusammen aufgebraucht sind, und gelb, solange
ein einzelnes Budget warnt oder aufgebraucht ist.

## Archivieren statt Löschen

Was noch etwas nennt, wird archiviert statt gelöscht: einen Kunden mit Auftrag oder Satz, einen Auftrag oder eine
Tätigkeit mit Satz oder Buchung lehnt der Server beim Löschen ab (`409 verwendet`).

Ein archivierter Kunde bekommt keine neuen Aufträge, ein archivierter Auftrag oder eine archivierte Tätigkeit keine
neuen Sätze und keine neuen Buchungen (`409 archiviert`); eine Buchung, die sie schon nennt, bleibt änderbar. Die
Aufträge eines archivierten Kunden zählen dabei mit: Sie bekommen keine neuen Sätze, und ein archivierter Auftrag
kommt erst nach seinem Kunden zurück.

Sonst geht zurückholen jederzeit. Jede Änderung steht in der [Audit-Kette](audit-kette.md).
