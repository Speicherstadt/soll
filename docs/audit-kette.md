---
title: "Audit-Kette und Prüfwert"
description: >-
  Wie Soll jede Änderung in einer Hash-Kette festhält, Änderungen an der Datenbank findet und was der Prüfwert
  am Stundenzettel bedeutet.
---

# Audit-Kette und Prüfwert

Jede Schreiboperation in Soll hängt in derselben Transaktion ein **Kettenglied** an. Einen anderen
Weg in die Tabellen von Soll gibt es nicht:

- Die Module des Servers lesen über eine Verbindung, die SQLite nur lesend öffnet.
- Die einzige schreibende Verbindung hat die Funktion, die das Glied anhängt.
- Ein Test prüft zusätzlich den Quellcode darauf, dass keine Datei an der Kette vorbei schreibt.

Schlägt eine Schreiboperation fehl, etwa weil ihr Kettenglied nicht angehängt werden kann, bleibt von ihr nichts in
der Datenbank, auch wenn der aufrufende Code den Fehler abfängt und weiterschreibt.

## Wogegen die Kette schützt

Die Trennung in eine lesende und eine schreibende Verbindung und der Test über den Quellcode schützen
vor **Versehen im Code**: Kein Modul kann aus Versehen an der Kette vorbei schreiben.

Gegen den, der den Server betreibt, schützen sie nicht, und das sollen sie auch nicht: Wer den Server betreibt, kann
seine Datenbank und seinen Code ändern. Dagegen steht der **Prüfwert** in der Hand jeder Person (siehe unten), den der
Betreiber nicht mehr ändern kann.

## Was ein Kettenglied enthält

| Feld | Bedeutung |
| --- | --- |
| Nummer | fortlaufend je Betrieb, ab 1 |
| Zeitpunkt | wann geschrieben wurde (UTC) |
| Akteur | wer geschrieben hat |
| Tabelle und Zeile | was geschrieben wurde |
| Aktion | eingefügt, geändert oder gelöscht |
| Hash des Inhalts | SHA-256 des neuen Inhalts der Zeile |
| Hash des Vorgängers | Hash des vorigen Glieds |
| Hash | SHA-256 über alles Vorige |

Jeder Betrieb hat seine eigene Kette. Der Inhalt selbst liegt getrennt vom Glied. Nach Ablauf der
Aufbewahrungsfrist kann er entfernt werden, ohne dass die Kette bricht, denn das Glied enthält nur
seinen Hash (Art. 5 Abs. 1 lit. e und Art. 17 DSGVO, GoBD Rz. 107 ff.). Entfernt wird in vier Fällen:

- **Aussonderung** ([Monatsabschluss](monatsabschluss.md#aufbewahrung-und-aussonderung)): Sie löscht die Zeile mit
  einem eigenen Glied und entfernt den gespeicherten Inhalt jedes Glieds, das sie geschrieben hat; die Glieder
  bleiben, und die Prüfung findet danach nichts.
- **Entzogene [NFC-Karte](terminal.md):** Die Inhalte ihrer Glieder gehen, weil jeder die verschlüsselten Schlüssel
  der Karte enthält; die Zeile der Karte bleibt.
- **Zugang zu [Haben](haben.md#kunden-abgleichen):** Beim Trennen und bei einem neuen Token gehen die Inhalte, die
  das bisherige Token enthalten.
- **[Abgelaufene Einladungen und Zugänge zur API](loeschkonzept.md#abgelaufene-zugangsmittel):** Soll löscht sie samt
  Inhalten; wer sie wann angelegt hat, steht weiter in den Gliedern.

## Was die Prüfung findet

- ein geändertes, entferntes oder eingeschobenes Kettenglied,
- einen geänderten Inhalt (ein entfernter Inhalt ist erlaubt),
- ein abgeschnittenes Ende der Kette, auch wenn danach weiter geschrieben wurde: das nächste Glied
  baut auf dem gespeicherten Kopf der Kette auf, nicht auf dem letzten verbliebenen Glied,
- eine Zeile, die an der Kette vorbei geändert, eingefügt oder gelöscht wurde.

## Prüfwert

Der Prüfwert ist die Nummer und der Hash des letzten Glieds, etwa `Nr. 1234 · 3f9a…` (64 Zeichen). Das Format stammt
aus Haben. Zum [Monatsabschluss](monatsabschluss.md) bekommt jede Person den Prüfwert des Kettenglieds, mit dem ihr
Monat abgeschlossen wurde, auf ihren Stundenzettel.

Wer den Server betreibt, kann die Datenbank ändern, aber nicht den Prüfwert, den die Person schon hat. Die Prüfung
zeigt eine Abweichung, wenn

- das Glied mit dieser Nummer fehlt (auch wenn die Kette samt Kopf dahinter abgeschnitten wurde),
- es nicht mehr mit dem Hash übereinstimmt,
- oder die Kette bis dahin nicht mehr in sich stimmig ist.

Ein Prüfwert stammt immer aus der Kette; eine Nummer, die sie nicht erreicht, heißt deshalb, dass Glieder fehlen.

## Signierte Stempelungen { #signatur }

Jedes Gerät nummeriert die Stempelungen einer Person fortlaufend und signiert jede mit einem eigenen Schlüssel, auch mit
Netz. Der Browser erzeugt ihn so, dass er sich nicht auslesen oder kopieren lässt (ECDSA P-256).

Der Server prüft bei jeder Stempelung Signatur, Gerät und Person:

- **Geändert:** Eine geänderte Zeit, Art oder Nummer passt nicht zur Signatur und wird abgelehnt.
- **Fremd:** Ein Gerät einer anderen Person oder eines anderen Betriebs gilt als unbekannt.
- **Zeiten:** Der Server speichert daneben die Zeit des Geräts und wann die Stempelung bei ihm ankam.
- **Doppelt:** Dieselbe Stempelung zweimal ergibt eine. Eine andere unter vergebener Nummer wird abgelehnt.
- **Fehlt eine Nummer**, zeigt Soll eine [Lücke](stempeln.md#lucke-in-der-nummer).
- **Nur eigene Anmeldung:** Die App meldet ein Gerät nur unter der Sitzung seiner Person an.
- **Gerät unbekannt** (etwa nach dem Zurückspielen einer älteren Sicherung): Die App meldet es so neu an und sendet die
  wartenden Stempelungen danach.

Am [Terminal](terminal.md#ohne-netz) gilt für Stempelungen ohne Netz:

- **Schlüssel des Tablets:** Das Tablet hat einen eigenen Schlüssel und signiert Nummer, Art, Zeit und Ausweis.
- **Ausweis nur verschlüsselt:** PIN, QR-Wert und Karte kann auf dem Tablet niemand lesen oder in einen anderen Eintrag übernehmen.
- **Beim Übertragen:** Der Server prüft die Signatur, erkennt die Person am Ausweis und markiert die Stempelung als
  „offline“.
- **Zeit:** Es zählt die Zeit des Tablets, um die Abweichung seiner Uhr beim Senden verschoben.

## Datenbank


Soll speichert in SQLite im WAL-Modus, die Datei `soll.db` liegt im Datenverzeichnis
(`SOLL_DATA_DIR`, Standard `data`). Die Migrationen sind im Programm enthalten und laufen beim Start.

- **Start verweigert:** wenn eine schon angewendete Migration sich geändert hat oder im Programm fehlt (etwa eine
  ältere Version auf einer neueren Datenbank).
- **Fremdschlüssel:** Während der Migrationen sind sie abgeschaltet, damit der Umbau einer Tabelle keine Zeilen
  mitlöscht, die auf sie verweisen. Vor dem Abschluss jeder Migration prüft Soll alle Verweise und nimmt sie bei einem
  Fehler zurück.
