# Projektzeit

Interna zu [Projektzeit](../projektzeit.md); nicht Teil der Website.

## API

Alle Routen liegen unter `/api/v1/projektzeit` und verlangen eine Sitzung im Betrieb:

| Route | Wer | Was |
| --- | --- | --- |
| `GET /kunden`, `GET /projekte`, `GET /taetigkeiten` | alle außer Geräten | lesen; Aufträge ohne `budgetCent` für alle außer Inhaber und Planer |
| `POST`, `PATCH /{id}`, `DELETE /{id}` auf `kunden`, `projekte`, `taetigkeiten` | Inhaber, Planer | anlegen, ändern (auch `archiviert: true` oder `false`), löschen |
| `GET /saetze`, `POST /saetze`, `DELETE /saetze/{id}` | Inhaber, Planer | Stundensätze |
| `GET /saetze/personen` | Inhaber, Planer | die Personen, die ein Satz nennen kann |
| `GET /saetze/gilt?projektId=&taetigkeitId=&nutzerId=&tag=` | Inhaber, Planer | der Satz, der für eine Buchung gilt, oder `nicht_hinterlegt` |
| `GET /stoppuhr?tag=&nutzerId=` | alle außer Geräten (eine andere Person nur Inhaber und Planer) | der Arbeitstag (ohne `tag` der der laufenden Buchung, sonst der heutige): `laufend`, `buchungen` mit `minuten` und `kommen`, `gebuchtMinuten`, `gestempeltMinuten` (`null` ohne Erfassung), `hinweis`, `luecken` mit `beginn`, `ende` und `minuten` (`null` ohne Erfassung und für eine andere Person), `zuletzt` |
| `GET /stoppuhr/notizen` | alle außer Geräten | `notizen`: Notizen der letzten 100 eigenen Buchungen mit `notiz` und `projektId`, neueste zuerst, je Auftrag einmal; nie die einer anderen Person |
| `POST /stoppuhr/start` | alle außer Geräten | `{ projektId, taetigkeitId, notiz? }`: startet die eigene Stoppuhr, `201` mit `laufend` und der beendeten Buchung `beendet`; dieselbe Kombination noch einmal ändert nichts (`200`) |
| `POST /stoppuhr/stopp` | alle außer Geräten | stoppt die eigene Stoppuhr; `beendet` ist `null` für eine Buchung ohne Minute, `409 laeuft_nicht` ohne laufende |
| `POST /buchungen` | alle außer Geräten (`nutzerId` einer anderen Person nur Inhaber und Planer) | `{ projektId, taetigkeitId, beginn, ende, notiz? }` in UTC-Millisekunden auf der vollen Minute: eine Buchung von Hand |
| `PATCH /buchungen/{id}`, `DELETE /buchungen/{id}` | die Person selbst, Inhaber und Planer | ändern (`projektId`, `taetigkeitId`, `beginn`, `ende`, `notiz`) oder löschen bis „abgerechnet“ |
| `POST /buchungen/abrechnen` | Inhaber, Planer | `{ buchungIds }`: markiert als abgerechnet, mit `centProStunde` und `betragCent` je Buchung |
| `GET /stundennachweise/vorschau?projektId=&von=&bis=&nutzerId=` | alle außer Geräten (`nutzerId` einer anderen Person und alle Personen nur Inhaber und Planer) | was der Kunde unterschreibt: `kunde`, `auftrag`, `zeilen`, `summeMinuten` und `stand`, der SHA-256 der Zeilen |
| `POST /stundennachweise` | wie die Vorschau | `{ projektId, von, bis, nutzerId?, stand, bemerkung?, unterzeichner, unterschrift }`, `unterschrift` als Liste von Strichen aus Punkten `[x, y]` (ganze Zahlen, 0 bis 600 und 0 bis 200): `201` mit dem Nachweis, `inhalt` und `inhaltHash` |
| `GET /stundennachweise`, `GET /stundennachweise/{id}` | alle außer Geräten (Mitarbeiter ihre eigenen) | die Nachweise ohne Inhalt, neueste zuerst; einer mit Inhalt |
| `GET /stundennachweise/{id}/pdf` | wie oben | das PDF, `stundennachweis-<Nummer>.pdf` |
| `GET /auswertung?von=&bis=&kundeId=&projektId=&taetigkeitId=&stand=&nutzerId=` | alle außer Geräten (`nutzerId` nur Inhaber und Planer, nur eingeschaltet) | die beendeten Buchungen der Spanne (höchstens ein Jahr), andere Rollen nur die eigenen: `buchungen` mit `minuten`, `person`, `kunde`, `auftrag`, `taetigkeit` und `stand` (`offen`, `im_nachweis`, `abgerechnet`), für Inhaber und Planer dazu `centProStunde` und `cent` (`null`: keiner); `summe` mit `minuten`, für Inhaber und Planer `cent` und `offenCent` |
| `GET /auswertung/csv?…` | wie oben | dieselben Buchungen als CSV, `projektzeit-<von>-bis-<bis>.csv` |
| `GET /auswertung/pdf?kundeId=&…` | wie oben | dieselben Buchungen als Stundenzettel für den Kunden, `stundenzettel-<von>-bis-<bis>.pdf`; `422 kunde_fehlt` ohne `kundeId`, `404 unbekannt` für einen Kunden, den der Betrieb nicht hat |
| `GET /auslastung?monat=JJJJ-MM` | Inhaber, Planer | das Team eines abgelaufenen Monats: `team` mit `art: "team"`, `personen` und den Werten, oder `art: "zu_klein"` mit `personen` und `mindestens`; `422 monat_laeuft` für einen laufenden Monat; dazu `jePersonSeit` |
| `GET /auslastung/personen?monat=JJJJ-MM` | Inhaber, Planer, nur eingeschaltet | `personen` mit `nutzerId`, `name` und den Werten; sonst `403 auswertung_aus` |
| `GET /auslastung/ich?monat=JJJJ-MM` | alle außer Geräten, nur eingeschaltet | `eigene`: die Werte der Person selbst; sonst `403 auswertung_aus` |
| `GET /auslastung/gebucht?monat=JJJJ-MM` | alle außer Geräten, nur ohne Modul Arbeitszeit | `eigene`: `gebuchtMinuten`, `abrechenbarMinuten`, `internMinuten` und `abrechenbarProzent` (von gebucht, `null` ohne Buchung) der Person selbst; sonst `403 arbeitszeit_an` |
| `PUT /auslastung/einstellung` | Inhaber | `{ jePerson }`: schaltet die Auswertung je Person ein oder aus, Antwort `{ jePersonSeit }` (`null`: aus) |
| `GET /haben/zugang` | Inhaber, Planer | `zugang`: `adresse`, `tokenGesetzt`, `geaendertAm`, oder `null`; nie das Token |
| `PUT /haben/zugang` | Inhaber | `{ adresse, token? }`: hinterlegt den Zugang; ohne `token` bleibt bei gleicher Adresse das hinterlegte (sonst `422 token_fehlt`); nur mit Sitzung |
| `DELETE /haben/zugang` | Inhaber | entfernt den Zugang; Übergebenes bleibt; nur mit Sitzung |
| `GET /haben/kontakte` | Inhaber, Planer | `kontakte` aus Haben mit `id`, `name`, `kundennummer` und `kundeId` des verbundenen Kunden |
| `POST /haben/kontakte/{kontaktId}` | Inhaber, Planer | `{ kundeId? }`: verbindet den Kunden (`200`) oder legt einen neuen an (`201`) |
| `GET /haben/buchungen?projektId=&von=&bis=` | Inhaber, Planer | `kontaktId` des Kunden (`null`: nicht verbunden) und `buchungen` mit `stand` (`offen`, `wartet`, `gesendet`, `abgerechnet`), `fehler`, `meldung`, `leistungId` |
| `POST /haben/uebergabe` | Inhaber, Planer | `{ buchungIds }` (1 bis 100): rechnet ab und übergibt; Antwort `buchungen` mit dem Stand jeder |

`GET /projekte` nennt je Auftrag `farbe`, den Namen der Palettenfarbe, oder `null` für keine, und
`farbwert`, den festen Wert als `#rrggbb`, den auch die App zeichnet (sonst `null`). `POST` und
`PATCH` nehmen den Namen.

| `farbe` | `blau` | `tuerkis` | `gruen` | `indigo` | `violett` | `pink` | `orange` | `grau` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `farbwert` | `#3b82f6` | `#0d9488` | `#5d960b` | `#6366f1` | `#8b5cf6` | `#db2777` | `#ea580c` | `#78716c` |

Dazu nennt `GET /projekte` je Auftrag `budget`: eine Zeile je gesetztem Budget mit `verbraucht`, `rest`
und `stufe` (`ok`, `warnung`, `aufgebraucht`), die Zeile in Cent nur für Inhaber und Planer.

Die Werte der Auslastung heißen `anwesendMinuten`, `abrechenbarMinuten`, `internMinuten`,
`ohneBuchungMinuten` und `abrechenbarProzent` (`null` ohne gestempelte Zeit). `GET /api/v1/betrieb`
nennt allen Mitgliedern `auswertungJePersonSeit` (`null`: aus oder eines der Module Projektzeit und
Arbeitszeit aus). Ohne Modul Arbeitszeit antworten `GET /auslastung` und `PUT /auslastung/einstellung`
mit `403 modul_aus`, `/personen` und `/ich` mit `403 auswertung_aus`.

Antworten: `400 ungueltig` bei falschen Angaben (auch Bruchteile von Minuten oder Cent, ein Zeitpunkt
außerhalb der vollen Minute), `404 unbekannt` (auch für die Buchung einer anderen Person ohne Recht
dazu), `409` mit `verwendet`, `archiviert`, `fest` (feste Tätigkeit), `doppelt`, `ueberschneidung`,
`abgerechnet`, `laeuft`, `laeuft_nicht`, `unterschrieben` oder `abweichung`, `422` mit
`kunde_unbekannt`, `projekt_unbekannt`, `taetigkeit_unbekannt`, `person_unbekannt`, `spanne`,
`kunde_fehlt` (Stundenzettel ohne Kunde) oder `leer` (nichts zu unterschreiben).

Haben antwortet unter `/haben` mit `409 haben_fehlt` (kein Zugang) oder `schluessel_falsch` (das Token
lässt sich mit dem jetzigen `SOLL_SECRET_KEY` nicht entschlüsseln), `422 kunde_ohne_haben`,
`kontakt_unbekannt`, `ohne_auftrag` (interne Zeit hat keinen Kunden) oder `zu_lang` (über 1.440 Minuten), und `502` mit `fehler`
(`nicht_erreichbar`, `adresse_intern`, `zugang_abgelehnt`, `recht_fehlt`, `abgelehnt`, `zu_viele`, `haben_fehler`) und
`meldung`, dem Text von Haben, wenn Haben die Kontakte nicht liefert.
