# Monatsabschluss

Interna zu [Monatsabschluss](../monatsabschluss.md); nicht Teil der Website.

## Für Entwickler

Die Endpunkte liegen unter `/api/v1/arbeitszeit/monat` und sind gesperrt, solange das Modul
Arbeitszeit aus ist; die Prüfseite liegt außerhalb davon.

| Endpunkt | Was | Wer |
| --- | --- | --- |
| `GET /monat?monat=JJJJ-MM&nutzerId=` | der Monat: Inhalt (abgeschlossen oder heute), offene Tage, Bestätigung, Abschluss mit Prüfwert, geänderte Tage, `tageswerte` (je Tag `sollMinuten`, `feiertag` und `gutschriftMinuten` nach R-33, beim Lesen berechnet und nicht Teil des Inhalts), `abschliessbarAb` (vor diesem Zeitpunkt kein Abschluss, sonst `null`), `ausgesondert` (`am`, `abgeschlossenAm`, `jahre` nach der Aussonderung, sonst `null`) | selbst; andere: Inhaber, Planer, Lohnbüro |
| `GET /monat/uebersicht?monat=JJJJ-MM` | der Stand aller Personen, nach Namen: `bestaetigung` (`am`, `gueltig`), `abgeschlossenAm`, `offeneTage`, `abschliessbarAb`, `verstoesse`, `hinweise`, `saldoMinuten`, `gesammelt` (darf mit anderen zusammen abgeschlossen werden). Mit 50 Personen und fast zwei Jahren Stempelungen 1 bis 2 s; zwischen zwei Personen lässt der Server andere Anfragen vor | Inhaber, Planer |
| `GET /monat/stundenzettel?monat=&nutzerId=` | der Stundenzettel als PDF; `410 ausgesondert` nach der Aussonderung | wie oben |
| `POST /monat/bestaetigen` | `{ monat }`: der eigene Monat, wie er heute steht | selbst |
| `POST /monat/abschliessen` | `{ monat, nutzerId, grund?, gesammelt? }`, schickt den Stundenzettel per Mail; Antwort mit `mail`; mit `gesammelt: true` (aus der Liste, eine Anfrage je Person, ohne `grund`) 409 `auffaellig` bei einem Befund oder ohne Soll; vor `abschliessbarAb` 409 `{ fehler: "schicht_kann_weiterlaufen", ab }` | Inhaber |
| `POST /monat/gegeneintrag` | `{ nutzerId, tag, minuten, grund }` zu einem Tag eines abgeschlossenen Monats | Inhaber, Planer |
| `POST /api/v1/pruefen` | `{ betriebId, pruefwert }` → `uebereinstimmend`, `abweichung` (mit `grund` und `tage`), `ausgesondert` (mit `monat`, `abgeschlossenAm`, `ausgesondertAm`, `jahre`), `unlesbar`, `unbekannt` | alle, ohne Anmeldung, höchstens 60 Aufrufe in der Minute je Adresse (429 `zu_viele`) |

Die Tabelle `monatsabschluesse` hat je Schritt eine Zeile (`bestaetigt`, `abgeschlossen`) mit dem
Inhalt als kanonischem JSON und seinem SHA-256; ein eindeutiger Index auf `sperrt` lässt je Person
und Monat einen Abschluss zu. `korrekturen` hält die Gegeneinträge. Beide stehen in der
Audit-Kette und werden nur angefügt. Den Inhalt baut `monatsinhalt.ts` als reine Funktion, mit
Testvektoren, das Fenster, aus dem ein Monat gelesen wird, `lesefenster()`; die Sperre prüft
`aenderungGesperrt()` vor jeder Schreibfunktion für Stempelungen, `abwesenheitGesperrt()` vor jeder
für Abwesenheiten und `schichtGesperrt()` vor Änderungen und Veröffentlichungen von Schichten in
Plan-Soll-Monaten. Ein Tag mit Abwesenheit trägt im Inhalt `abwesenheiten` (Art, halber Tag,
Kind, an einem Tag mit Urlaub auch „Bescheinigung liegt vor“), ein Tag mit Soll aus dem Plan
zusätzlich `planMinuten`; ein Tag ohne hat die jeweiligen Schlüssel nicht, so behalten frühere
Monate ihren Inhalt und ihren Prüfwert. Die Aussonderung (`aussonderung.ts`,
die Frist in `aufbewahrung.ts`) löscht über `aussondern` des Schreibers der Kette, der mit der Zeile
die gespeicherten Inhalte ihrer Glieder entfernt, und schreibt `aussonderungen`.

Mail kommt über SMTP aus `SOLL_SMTP_URL` (etwa `smtps://soll:geheim@mail.example.de:465`) mit dem
Absender aus `SOLL_MAIL_VON`; beide zusammen oder keins. Die Tests schicken an einen SMTP-Testserver.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**monatsabschluss, Alle Personen auf einmal**

- Es braucht sie nicht, um Lohn abzurechnen, und eine Gegenüberstellung aller Personen soll so wenige wie möglich erreichen. Keine Rangfolge:

**monatsabschluss, Danach ist der Monat gesperrt**

- eine Änderung der Sollquelle (Soll aus dem Plan) für einen Tag in oder vor dem letzten abgeschlossenen Monat (`409 monat_gesperrt`),
- in einem mit Soll aus dem Plan abgeschlossenen Monat das Ändern oder Entfernen veröffentlichter Schichten und das Veröffentlichen von Entwürfen (`409 monat_abgeschlossen`),

**monatsabschluss, Prüfwert und Prüfseite**

- 1234 · 3f98…` (Nummer und 64 Zeichen).
