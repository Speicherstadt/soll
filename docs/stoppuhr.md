---
title: "Stoppuhr: Projektzeit buchen"
description: >-
  Zeit auf Aufträge buchen: mit einem Tipp starten und wechseln, Lücken nachtragen und Buchungen ändern, bis
  sie abgerechnet sind.
---

# Stoppuhr und Buchungen

Unter **Heute** steht die Stoppuhr, für alle, die Projektzeit buchen (alle Rollen außer Geräten); mit
Arbeitszeit neben dem Stempelknopf, am Handy darunter; ohne (Solo) allein über die volle Breite, mit der
[laufenden Woche](#solo-woche). Sie gehört zum Modul [Projektzeit](projektzeit.md).

## Starten und wechseln

- **Eine je Person.** Je Person läuft höchstens eine Stoppuhr. Der Server erzwingt das, auch bei zwei
  Tipps zugleich: Ein eindeutiger Index über die laufenden Buchungen einer Person lässt keine zweite
  zu.
- **Wechsel mit einem Tipp.** Das Formular schlägt vor, was zuletzt gebucht wurde: Läuft nichts, setzt ein Tipp auf
  „Starten“ die letzte Buchung fort; läuft die Stoppuhr, wechselt ein Tipp auf „Wechseln“ zurück zu dem, was davor
  lief.
    - Im Auftrag-Select stehen oben unter „Zuletzt gebucht“ die letzten drei Aufträge, darunter alle weiteren; wer
      einen der letzten wählt, bekommt die dort zuletzt gebuchte Tätigkeit vorgewählt.
    - Ein Wechsel beendet die laufende Buchung und startet die nächste in derselben Transaktion: Die eine endet in der
      Minute, in der die nächste beginnt, ohne Lücke und ohne Überschneidung.
    - „Ohne Auftrag (intern)“ bucht interne Zeit, etwa Werkstatt oder Lager.
- **Notiz beim Start.** Das Formular nimmt eine Notiz mit, wenn man will; ohne sie bleibt ein Tipp auf „Starten“ oder
  „Wechseln“ ein Tipp.
    - Die Notiz steht an der neuen Buchung und unter der laufenden Uhr, wo sie sich ohne Dialog ändern lässt (Enter
      oder das Feld verlassen speichert).
    - Wählt das Formular dieselbe Auftrag-Tätigkeit-Kombination wie die laufende Buchung, startet nichts Neues, die
      Notiz kommt dann an die laufende Buchung.
- **Frühere Notizen.** Beim Tippen schlägt jedes Notizfeld (Start, laufende Buchung, Dialog) bis zu fünf eigene
  Notizen vor, die den Text enthalten, die des gewählten Auftrags zuerst.
    - Gesucht wird in den letzten 100 eigenen Buchungen; auch Inhaber und Planer sehen dort nur ihre eigenen.
    - Ein Vorschlag füllt nur den Text, Auftrag und Tätigkeit bleiben.
- **Ganze Minuten.** Beginn und Ende gelten auf die volle Minute (die Sekunden fallen weg), die Dauer hat ganze
  Minuten.
    - Eine Buchung, die in ihrer ersten Minute gestoppt oder gewechselt wird, hat keine Minute und wird nicht gebucht.
    - Die Nacht der Zeitumstellung zählt ihre echten Minuten.
- **Anzeige mit Sekunden.** Die laufende Uhr zeigt Stunden, Minuten und Sekunden (`0:00:12`), damit man sieht, dass
  sie läuft; der Punkt daneben pulsiert, außer das Gerät bittet um weniger Bewegung.

    Die Sekunden zählen ab dem auf die Minute abgerundeten Beginn der Buchung, Stunden und Minuten der Anzeige sind
    also genau die, die gebucht werden.

## Am Handy, am Desktop und ohne Arbeitszeit

- **Auf jeder Seite.** Läuft eine Buchung, steht sie auch außerhalb von **Heute**: am Desktop in der Seitenleiste, am
  Handy über der Tab-Leiste, mit Farbe und Name des Auftrags, laufender Zeit und „Stoppen“.
    - Nach dem Stoppen steht dort kurz, was gebucht ist.
    - Ein Tipp auf den Namen führt zu Heute, wo man startet und wechselt.
    - Am Terminal fehlt die Anzeige.
- **Am Handy unter den Stempelknöpfen.**{ #am-handy } Unter **Heute** steht dort die Stoppuhr als kurze Zeile, ohne
  Scrollen erreichbar: Läuft eine Buchung, mit Zeit, „Stoppen“ und „Wechseln“; ist man eingestempelt und läuft nichts,
  mit der zuletzt gebuchten Kombination aus Auftrag und Tätigkeit.
    - Morgens startet also nach „Kommen“ ein zweiter Tipp die Arbeit von gestern.
    - Ohne den Tipp bucht Soll nichts.
    - Ist der Auftrag, sein Kunde oder die Tätigkeit inzwischen archiviert, steht nur „Auftrag wählen“
      da. Eine ältere Buchung schlägt Soll dort nicht vor, sie wäre nicht die letzte.
    - In der Pause bietet die Zeile nichts an, sonst wäre die Pause gebucht. Was läuft, bleibt auch in
      der Pause und nach „Gehen“ zu sehen: Soll stoppt die Stoppuhr nicht von selbst.
    - Nach jedem Tipp ruhen die Knöpfe zwei Sekunden, wie beim
      [Stempeln](stempeln.md#der-knopf). Ohne Netz bucht die Stoppuhr nicht, anders als das Stempeln:
      Die Zeile meldet „Keine Verbindung zum Server“, und man tippt später noch einmal.
- **Ohne Modul Arbeitszeit: die laufende Woche.**{ #solo-woche } Unter der Stoppuhr stehen Montag bis Sonntag
  mit der gebuchten Zeit je Tag und der Summe der Woche. Ein Tipp auf einen Tag zeigt darunter seine
  Buchungen; andere Wochen öffnet das Datumsfeld.
    - Gezählt wird wie in der [Auswertung](auswertung.md): Eine laufende Buchung zählt erst, wenn sie gestoppt ist
      (die Karte sagt das, solange eine läuft), denn dieselben Tage sollen auf beiden Seiten dieselbe Summe haben.

        Eine Buchung über Mitternacht gehört ganz zu dem Tag, an dem sie beginnt, die Nacht der Zeitumstellung zählt
        ihre echten Minuten.
    - Es sind nur die eigenen Buchungen, auch wenn eine externe Person im Betrieb Zeit bucht.
    - Nach Mitternacht zeigt eine offene Seite den neuen Tag, außer man hat selbst einen anderen gewählt.
      Lädt ein gewählter Tag nicht, steht das bei seinem Datum; Woche und Stoppuhr bleiben bedienbar.

## Arbeitstag, Hinweis und Lücken

- **Verweis auf die Stempelung.** Jede Buchung gehört zu einem Arbeitstag: dem Tag der Schicht, in die ihr Beginn
  fällt (eine Buchung nach Mitternacht in einer Nachtschicht zum Tag, an dem die Schicht beginnt), außerhalb jeder
  Schicht zum Kalendertag ihres Beginns.
    - Der Arbeitstag wird beim Schreiben festgehalten, damit Satz und Abrechnung nicht mit einer späteren Korrektur
      wandern.
    - Das Kommen der Schicht nennt Soll beim Lesen nach dem Stand der Stempelungen („Schicht ab 7:00“ oder „außerhalb
      der Schicht“).
- **Hinweis bei mehr Projektzeit als Arbeitszeit.** Übersteigt die gebuchte Zeit eines Arbeitstags die gestempelte
  Arbeitszeit (§ 2 Abs. 1 ArbZG, wie unter Heute gezählt), zeigt der Tag einen Hinweis mit beiden Summen und der
  Differenz.
    - Projektzeit ist Teil der Arbeitszeit; mehr davon heißt, eine Buchung oder eine Stempelung stimmt nicht.
    - Soll ändert nichts und sperrt nichts.
    - Ohne Modul Arbeitszeit oder für jemanden, der in Soll nicht stempelt, gibt es keinen Hinweis.

- **Lücken füllen.** In der Liste der Buchungen steht gestempelte Arbeitszeit, die noch nicht gebucht ist, als ruhige
  Zeile („10:15–11:00 · nicht gebucht · 0:45“).
    - „Buchen“ öffnet „Buchung nachtragen“ mit diesem Beginn und Ende; Auftrag und Tätigkeit wählt man selbst.
    - Es ist ein Angebot, keine Warnung, und nichts wird von selbst gebucht.
    - Ruhepausen sind keine Lücke; eine Unterbrechung unter 15 Minuten zählt als Arbeitszeit
      (§ 4 Satz 2 ArbZG).
    - Lücken unter 5 Minuten fehlen, sie entstehen beim Wechseln und Stempeln von selbst.
    - Zieht das Arbeitszeitmodell die Pause automatisch ab, zeigt die Zeile die ganze gestempelte Zeit, denn Soll weiß
      nicht, wann die Pause lag.
        - Man lässt sie beim Buchen selbst weg, sonst erscheint der Hinweis auf mehr Projektzeit.
        - Fehlen nur noch die abgezogenen Minuten, gibt es keine Lücke mehr; Lücken unter 5 Minuten zählen dabei nicht
          mit.
    - Jede Person sieht nur ihre eigenen Lücken, auch Inhaber und Planer. Ohne gestempelte Zeit (Solo)
      gibt es keine.

| Beispiel (Sandra, 20.11.2026) | gestempelt | gebucht | Hinweis |
| --- | --- | --- | --- |
| Kommen 7:00, Gehen 9:00; Montage 7:00–9:00 | 2:00 | 2:00 | keiner |
| dazu Fahrt 10:00–10:45 | 2:00 | 2:45 | 0:45 mehr |
| Stoppuhr seit 7:00, Kommen 7:10, jetzt 8:00 | 0:50 | 1:00 | 0:10 mehr |
| keine Stempelung, Fahrt 10:00–11:00 | 0:00 | 1:00 | 1:00 mehr |
| ohne Modul Arbeitszeit, Fahrt 10:00–11:00 | – | 1:00 | keiner |

## Buchungen ändern bis „abgerechnet“

Die Person ändert, trägt nach und löscht ihre eigenen Buchungen, Inhaber und Planer die aller Personen. Eine Buchung
von Hand ist abgeschlossen: Sie endet nach ihrem Beginn, nicht in der Zukunft und höchstens 24 Stunden danach (`422
spanne`).

Lief eine Stoppuhr länger, lassen sich Notiz, Auftrag und Tätigkeit trotzdem ändern; geprüft wird die Zeit erst, wenn
man sie ändert. Buchungen derselben Person überschneiden sich nicht (`409 ueberschneidung`); aneinander anschließen
dürfen sie. Eine laufende Buchung behält ihr offenes Ende; beendet wird sie mit Stoppen (`409 laeuft`).

Statt des Endes nimmt der Dialog auch eine **Dauer** in Stunden: `2`, `2:30`, `2,5` oder `2.5`, mehr als 0 und
höchstens 24. Soll trägt das Ende sofort ins Feld ein, bei Bedarf mit „am nächsten Tag“, und bucht Beginn plus Dauer
in echten Minuten, auch in der Nacht der Zeitumstellung.

Ein Bruchteil einer Stunde gilt auf die nächste ganze Minute (`1,33` sind 80 Minuten). Wer das Ende danach von Hand
ändert, bucht wieder mit dem Ende. Beim Ändern steht die bisherige Dauer blass im Feld.

Der **Beginn bleibt Pflicht**, auch ohne Modul Arbeitszeit. Eine Buchung, die Soll ohne Beginn an die letzte des Tages
anhängt, hätte ohne frühere Buchung am Tag keinen Anker, könnte in der Zukunft enden und trüge Zeiten, die niemand
eingegeben hat.

Stattdessen schlägt Soll beim Nachtragen als Beginn das Ende der letzten beendeten Buchung des Tages vor; ohne eine
solche bleibt das Feld leer.

**Abgerechnet** markieren Inhaber und Planer, von Hand oder mit der [Übergabe an Haben](haben.md). Danach ist die
Buchung gesperrt (`409 abgerechnet`), und sie behält den Satz, mit dem sie abgerechnet wurde: den Satz, der an ihrem
Arbeitstag gilt, für eine abrechenbare Tätigkeit auf einem Auftrag, sonst keinen. Eine spätere Änderung der Sätze
ändert keine Rechnung.

Abgerechnet werden alle genannten Buchungen oder keine; eine laufende nicht.

Ein **abgeschlossener Monat** sperrt Projektzeit nicht: Die Stempelungen sind die Aufzeichnung nach
§ 16 Abs. 2 ArbZG und werden gesperrt, die Projektzeit ist eine Grundlage der Rechnung und bleibt bis
„abgerechnet“ änderbar.
