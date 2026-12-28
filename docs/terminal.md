---
title: "Stempel-Terminal am Tablet oder PC"
description: >-
  Ein Tablet oder PC am Eingang als Terminal: koppeln, mit PIN, QR-Code, NFC-Karte oder USB-Leser stempeln,
  auch ohne Netz.
---

# Terminal

Ein Tablet oder PC am Eingang wird zum Stempel-Terminal. Wer dort stempelt, braucht weder Handy noch Anmeldung: Die PIN,
ein QR-Code oder eine Karte erkennt die Person, ein Tipp stempelt. Der Inhaber schaltet das Modul **Terminal** unter
Einstellungen ein und richtet alles ein: Koppeln, PIN, QR-Code, Karten und Entsperren. Gedacht ist es für ein Tablet im Querformat (1280 × 800).

Direkt zu: [Koppeln](#koppeln) · [PIN und QR-Code](#pin-und-qr-code) · [NFC-Karten](#nfc-karten) ·
[USB-Leser](#usb-leser) · [Stempeln](#stempeln) · [Sperre](#sperre) · [Ohne Netz](#ohne-netz)

![Das Terminal im Querformat: Uhr, Betrieb und das Feld für die PIN](assets/screenshots/terminal-light-terminal.png#only-light)
![Das Terminal im Querformat: Uhr, Betrieb und das Feld für die PIN](assets/screenshots/terminal-dark-terminal.png#only-dark)

## Terminal koppeln { #koppeln }

1. Öffne **Einstellungen → Terminal**, gib einen Namen (etwa „Eingang“) und erzeuge den Code (acht Zeichen, etwa
   `K7QM-4WZD`).
2. Öffne auf dem Tablet `/terminal` deiner Instanz und gib den Code ein.

- **Code:** gilt **10 Minuten und nur einmal**. 0, O, 1, I kommen nicht vor; Groß/Klein und Strich egal.
- **Rechte:** Das Tablet darf nur Personen erkennen und für sie stempeln, keine Zeiten, Mitglieder oder Einstellungen
  lesen.
- **Entkoppeln** sperrt sofort (nach Rückfrage).

!!! warning "Vor dem Entkoppeln übertragen lassen"

    Hat das Tablet Stempelungen ohne Netz gespeichert, warte, bis sie übertragen sind. Ein entkoppeltes Terminal
    überträgt nichts mehr.

## PIN und QR-Code

Unter Einstellungen zeigt die Tabelle **PIN und QR-Code** alle, die stempeln.

- **PIN:** 6 bis 8 Ziffern, vom Inhaber gesetzt, im Betrieb nur einmal. Gespeichert nur als Hash.
- **QR-Code:** Der Inhaber stellt ihn aus und druckt ihn **gleich aus**, er wird nicht noch einmal gezeigt. Karte
  verloren? Stelle einen neuen aus (der alte wird ungültig) oder entziehe ihn.
- **Kamera:** Die Person hält den QR-Code vor die Frontkamera. Das Bild bleibt auf dem Tablet und wird
  **weder gespeichert noch gesendet**, die Kamera geht danach aus.
- **Nie erfasst:** Fotos, Fingerabdrücke oder Standorte nimmt Soll beim
  Stempeln nie.
- **Browser ohne Barcode-Erkennung** zeigt nur das Ziffernfeld.

## NFC-Karten

Unter **Einstellungen → NFC-Karten → Karte eintragen** ordnest du eine Karte einer Person zu.

| Kartenart | Erkennung |
| --- | --- |
| Einfache Karte (MIFARE Classic, NTAG 213/215/216, Ausweis) | Karte **plus PIN** |
| NTAG 424 DNA | Karte allein |

- **Einfache Karte:** Ihre Seriennummer (UID) lässt sich kopieren, deshalb immer mit PIN. Falsche PIN zur Karte zählt als
  Fehlversuch.
- **NTAG 424 DNA:** Gib UID (7 Bytes), SDMMetaReadKey und SDMFileReadKey ein, mit denen die Karte eingerichtet wurde.
  Schlüssel aus lauter Nullen (ab Werk) werden abgelehnt.
- **Datenschutz:** Die Liste zeigt Name, Art und Datum, nie UID oder Schlüssel. Jede UID gibt es im Betrieb einmal.
- **Gespeichert:** die UID nur als Kennung mit geheimem Schlüssel, die Schlüssel einer NTAG 424 DNA nur verschlüsselt.
- **Entziehen** sperrt sofort und löscht die Schlüssel, auch aus der [Audit-Kette](audit-kette.md).
- **Karte neu vergeben:** Sie ist dann eine neue Karte. Der alte Verlauf bleibt bei der früheren Person.
- **Karten lesen (Web NFC):** nur Chrome auf Android, über HTTPS und bei sichtbarer Seite. Beim ersten Mal tippe auf
  **Karten lesen einschalten**. Sonst bleiben PIN, QR-Code und USB-Leser.

## USB-Leser { #usb-leser }

An einem PC mit Chrome, Edge oder Firefox liest ein USB-Leser auch Transponder ohne NFC (etwa
[EM4100](https://www.priority1design.com.au/em4100_protocol.html), 125 kHz). Er tippt die Nummer wie eine Tastatur, ohne
Treiber. Serielle Leser gehen nicht.

1. Öffne **Einstellungen → NFC-Karten → Karte eintragen**.
2. Lege den Transponder auf den Leser.
3. Prüfe die Person und speichere (das Enter des Lesers speichert noch nicht).

!!! warning "PIN ist Pflicht"

    Die Nummer lässt sich kopieren oder von Hand tippen. Der Transponder gilt deshalb nur zusammen mit der PIN.

- **Gleiches Format** für alle Leser im Betrieb, sonst erkennt Soll den Transponder nicht.
- **Leser einstellen:** Tastenabstand („Key Interval“), auch vor dem Enter, deutlich unter 50 ms (10 bis 30), und
  führende Nullen mitsenden.
- **Erkennung:** Ab sechs Zeichen mit höchstens 50 ms Abstand gilt als Leser. Langsameres oder Kürzeres geht als getippt an die PIN
  (Menschen tippen im Schnitt
  [nicht schneller als etwa 60 ms](https://www.pokristensson.com/pubs/DhakalEtAlCHI2018.pdf)).

??? note "Welche Zahlenformate gehen?"

    Ein EM4100 trägt 40 Bit, also 10 Hex-Zeichen oder höchstens 13 Ziffern; kürzere Formate lassen vordere Bytes weg.
    Auch 14 oder 20 Hex-Zeichen gehen. Groß/Klein, Leerzeichen, Striche und Doppelpunkte zählen nicht.

    | Format | Beispiel |
    | --- | --- |
    | dezimal, 10 Ziffern | `0040856714` |
    | dezimal ohne führende Nullen | `40856714` |
    | dezimal, 8 Ziffern | `07302282` |
    | hexadezimal, 10 Zeichen | `01026f6c8a` |
    | hexadezimal, 8 Zeichen | `026f6c8a` |

## Stempeln

1. Die Person gibt ihre PIN ein, hält den QR-Code hin oder legt die Karte auf (einfache Karte oder Transponder: danach
   die PIN).
2. Das Terminal zeigt Name, Stand, Soll und Ist und den nächsten Hinweis.
3. Die Person tippt **Kommen**, **Pause starten**, **Pause beenden** oder **Gehen**.

Ohne Tipp geht es nach 15 Sekunden zurück zur Uhr, nach dem Stempeln nach 5. Nach getippter PIN sind die Knöpfe eine Sekunde gesperrt, nach QR-Code oder
Karte nicht.

Es zählt die Uhr des Servers. Die Stempelung
trägt „Terminal“ und erscheint unter Heute und Zeiten.

## Sperre

Falsche PINs, QR-Codes und Karten zählt das Terminal je Tag:

- **Nach je fünf** wartet es eine, dann zwei, dann vier Minuten.
- **Nach dem zwanzigsten** bleibt es bis Mitternacht gesperrt (höchstens 20 falsche PINs am Tag). Richtige Eingaben
  heben nichts auf.
- **Entsperren:** Der Inhaber sieht unter Einstellungen die Sperrzeit und tippt **Entsperren**. Die Zählung bleibt: Nach
  fünf weiteren ist es wieder bis Mitternacht gesperrt.

Unbekannte Karte, falsche PIN oder gefälschte Nachricht: Das Terminal sagt immer dasselbe. Alles steht in der
Audit-Kette. Ein gesperrtes Terminal fragt alle 15 Sekunden nach, ob es wieder geht.

## Ohne Netz

Ohne Netz stempelt das Terminal weiter. Als „ohne Netz“ gilt auch eine Antwort nach 15 Sekunden oder die Fehlerseite
eines Reverse Proxys beim Neustart. Kommt der Aufruf doch noch an, bleibt es bei einer Stempelung.

Links unter dem Namen steht **Verbunden** oder **Ohne Netz**, wie viele
Stempelungen warten und wann zuletzt eine ankam.

1. PIN, QR-Code oder Karte wie sonst. Das Terminal zeigt **keinen Namen** („Keine Verbindung zum Server“).
2. Die Person tippt **Kommen**, **Pause starten** oder **Gehen**.
3. Sie liest „Kommen um 07:58 gespeichert“. Die Übertragung geht von selbst, auch alle 30 Sekunden.

Soll stempelt auch hier nie selbst.

- **Falsche PIN** fällt erst beim Übertragen auf. Die Person sieht „gespeichert“; du siehst später die Ablehnung und
  trägst nach.
- **Abgelehnte Einträge und Lücken** sieht der Inhaber unter **Einstellungen → Terminal**, mit Grund (PIN/Karte/QR
  unbekannt, Ausweis nicht lesbar, gesperrt, Monat abgeschlossen).
- **Nach zwanzig falschen Versuchen** lehnt der Server PINs (auch mit Karte) ungeprüft als „gesperrt“ ab, QR-Code und NTAG 424 DNA
  prüft er weiter.
- **Karte doppelt gelesen:** Eine NTAG-424-Nachricht zählt nur einmal. Antwortet der Server nicht, bittet das Terminal,
  die Karte noch einmal aufzulegen.
- **Karte inzwischen mit Netz gelesen?** Dann gilt die ältere Nachricht als Wiederholung. Der Inhaber sieht den Eintrag
  als abgelehnt und trägt die Stempelung nach.
- **Antwort verloren:** Kommt der Aufruf mehr als eine Minute nach dem Tipp an, korrigiert der Server die Stempelung auf
  die Zeit des Tipps. Grund und Korrektur stehen in den Änderungen des Tages.
- **Nach einem [Austritt](anmeldung.md#austritt)** zählt, wann gestempelt wurde: bis zum Ende des letzten Tages.
- **Sicherer Speicher:** PIN, QR-Wert und Karte liegen nur verschlüsselt auf dem Tablet; niemand dort kann sie lesen. Jeder
  Eintrag ist [signiert](audit-kette.md#signatur).
- **Ohne HTTPS** (kein WebCrypto) stempelt das Terminal nur mit Netz.

## Läuft von selbst

- **Bildschirm** bleibt an, solange die Seite offen ist.
- **Fehler:** Das Terminal startet nach fünf Sekunden neu; kommt das Netz zurück, lädt es sofort.
- **Neue Version:** stündlich geprüft, geladen, sobald 30 Sekunden niemand davorsteht.
- **Kamera:** geht nach einer Minute ohne QR-Code aus.

Wie es im Inneren funktioniert: [Interna zum Terminal](entwicklung.md#interna).
