---
title: "Projektzeit: Kunden, Aufträge, Sätze"
description: >-
  Kunden, Aufträge, Tätigkeiten, Stundensätze und Budgets im Modul Projektzeit von Soll: wer was sieht und
  welcher Satz gilt.
---

# Projektzeit: Kunden, Aufträge und Stundensätze

Unter **Projekte** legst du als Inhaber oder Planer an, worauf dein Team Zeit bucht. Die Projektzeit ist ein eigenes Modul: Ist es aus, fehlt
der Bereich im Menü, deine Daten bleiben erhalten.

Direkt zu: [Kunden und Aufträge](#kunden-und-auftrage) · [Tätigkeiten](#tatigkeiten) · [Stundensätze](#stundensatze) ·
[Budgets](#budgets) · [Stoppuhr](stoppuhr.md) · [Auswertung und Nachweis](auswertung.md) · [Haben](haben.md)

![„Projekte“ am Desktop: Kunden und Aufträge](assets/screenshots/projekte-light-desktop.png#only-light)
![„Projekte“ am Desktop: Kunden und Aufträge](assets/screenshots/projekte-dark-desktop.png#only-dark)

## Wer was darf { #wer-was-sieht }

Aufträge und Stundensätze führen **Inhaber und Planer**. Nur sie können anlegen und ändern, was diese Seite
beschreibt. Das Terminal sieht nichts davon.

| Was | Inhaber, Planer | Andere |
| --- | --- | --- |
| Aufträge und Tätigkeiten | ansehen und ändern | ansehen |
| Kunden | ansehen und ändern | nur über die [API](api.md) ansehen |
| Budget in Euro, Stundensätze | ja | nein |
| Buchungen | alle sehen und abrechnen | eigene |
| [Auswertung](auswertung.md) | alle, mit Beträgen | eigene, ohne Geld |
| [Auslastung](auswertung.md#auslastung) | Team; Person, wenn an | eigene, wenn an |
| [Stundennachweise](auswertung.md#stundennachweis) | alle | eigene |
| [Haben](haben.md) | verbinden, abgleichen, übergeben | nichts |

- **Nur der Inhaber** trägt den Zugang zu Haben ein, schaltet den Kundenabgleich ein oder aus und schaltet die Auswertung je Person ein.
- **Andere** heißt Mitarbeiter, Lohnbüro, Betriebsrat und Externe.
- **Ohne Modul Arbeitszeit** gibt es keine Auslastung. Jede Person, auch du als Inhaber, sieht dann nur die
  [eigenen gebuchten Stunden](auswertung.md#ohne-arbeitszeit).

## Kunden und Aufträge

1. Lege unter **Projekte** einen **Kunden** an: Name, bei Bedarf eine Kundennummer.
2. Lege darunter einen **Auftrag** an: Name, bei Bedarf Auftragsnummer, [Budget](#budgets) und Farbe.

- **Falscher Kunde?** Den Kunden eines Auftrags kannst du nicht ändern. Lege einen neuen Auftrag an.
- **Farbe:** Sie steht als Punkt vor dem Namen, in der Liste, in der Stoppuhr und bei den Buchungen. Du wählst sie beim
  Anlegen oder in der Liste: Blau, Türkis, Grün, Indigo, Violett, Pink, Orange oder Grau.
- **Ohne Farbe** steht kein Punkt da. Der Name des Auftrags steht immer daneben.
- **Aus Haben oder einem Import:** Soll merkt sich, woher ein Kunde oder Auftrag stammt. Ein zweiter Abgleich legt ihn
  deshalb nicht doppelt an.

## Tätigkeiten

Vier interne Tätigkeiten sind fest eingebaut: **Fahrt, Werkstatt, Lager und Schulung**. Du kannst sie weder umbenennen
noch löschen, und sie heißen in jeder Sprache passend.

- **Abrechnen:** Die festen Tätigkeiten sind zuerst nicht abrechenbar. Rechnest du etwa die Fahrt zum Kunden ab,
  stellst du das an der Tätigkeit ein.
- **Eigene Tätigkeiten** wie „Montage“ oder „Wartung“ legen Inhaber und Planer an. Sie sind abrechenbar und stehen in den
  Listen vor den festen.
- **Ohne Beschäftigte** eingerichtet? Dann sind alle vier festen zuerst ausgeblendet.

Eine feste Tätigkeit, die du nicht brauchst, blendest du als Inhaber oder Planer aus:

1. Öffne **Projekte → Tätigkeiten**.
2. Blende die Tätigkeit aus. Später kannst du sie wieder einblenden.

Ausgeblendet fehlt sie in der Stoppuhr, beim Nachtragen und bei neuen Stundensätzen. Alte Buchungen, Stundennachweise
und Übergaben an Haben zeigen sie weiter.

## Stundensätze

Ein Stundensatz gilt ab einem Tag. Du kannst ihn für den ganzen Betrieb festlegen oder genauer: für eine Tätigkeit,
einen Auftrag oder Kunden und eine Person.

- **Auftrag oder Kunde**, nie beides: Der Auftrag bringt seinen Kunden mit.
- **Person:** nur jemand, der Projektzeit bucht, nicht das Terminal.

Für eine Buchung gilt der **genaueste passende Satz**, in dieser Reihenfolge:

1. Tätigkeit (mit Auftrag vor ohne)
2. Auftrag
3. Kunde
4. nur die Person
5. der Satz des Betriebs

- **Person vor alle:** Auf jeder Stufe geht der Satz einer Person dem Satz für alle vor.
- **Neuere Sätze:** Von gleich genauen Sätzen gilt der mit dem spätesten Beginn bis zum Tag der Buchung.
- **Kein Satz passt:** Dann steht „nicht hinterlegt“. Soll rät keinen Betrag.
- **Rundung:** Der Betrag ist Minuten × Satz ÷ 60, auf den Cent gerundet (ab einem halben Cent aufwärts). Die
  Arbeitszeit selbst wird nie gerundet.

| Beispiel: Sandra, Auftrag „Bad Elbhof“, Montage | Es gilt |
| --- | --- |
| Satz des Betriebs 55,00 € | 55,00 € |
| dazu Sandra 60,00 € | 60,00 € |
| dazu Kunde Elbhof 65,00 € | 65,00 € |
| dazu Auftrag „Bad Elbhof“ für Sandra 80,00 € | 80,00 € |
| dazu Montage 85,00 € | 85,00 € |

## Budgets

Gib einem Auftrag ein Budget in Stunden, in Euro oder beidem.

- **Warnung:** ab 80 % (je Auftrag von 1 bis 100 % einstellbar).
- **Aufgebraucht:** ab 100 %.
- **Was zählt:** jede gebuchte Minute, auch eine laufende Stoppuhr. Beim Geld zählen die abrechenbaren Minuten:
  Abgerechnete mit ihrem damaligen Satz, die übrigen mit dem Satz ihres Arbeitstags. Ohne Satz zählt kein Betrag.
- **Wo du es siehst:** in der Liste der Aufträge als „verbraucht von Budget“. Den Teil in Euro sehen nur Inhaber und
  Planer.
- **Ring oben:** zeigt alle Stundenbudgets zusammen, auch über 100 %. Rot heißt zusammen aufgebraucht, Gelb heißt, ein
  einzelnes Budget warnt oder ist aufgebraucht.

## Löschen oder archivieren { #archivieren-statt-loschen }

Was schon benutzt wird, kannst du nicht löschen, nur archivieren: einen Kunden mit Auftrag oder Satz, einen Auftrag
oder eine Tätigkeit mit Satz oder Buchung.

- **Archivierter Kunde:** bekommt keine neuen Aufträge. Auf seine Aufträge kannst du nicht mehr buchen, und sie bekommen
  keine neuen Sätze.
- **Archivierter Auftrag oder Tätigkeit:** keine neuen Sätze und Buchungen. Vorhandene Buchungen kannst du weiter
  ändern.
- **Zurückholen** geht jederzeit. Ein Auftrag kommt aber erst zurück, wenn sein Kunde zurück ist.

Jede Änderung steht in der [Audit-Kette](audit-kette.md).
