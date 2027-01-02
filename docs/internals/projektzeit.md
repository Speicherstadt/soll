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

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**projektzeit, Kunden und Aufträge**

- Jede Farbe hat einen festen Wert mit mindestens 3:1 Kontrast zu jeder Fläche, hell und dunkel; ein freier Farbwert geht nicht.
- Kunde, Auftrag und eigene Tätigkeit können eine Kennung in einer anderen Quelle tragen (`externQuelle` und `externId`, nur zusammen): den Kontakt in Haben oder die Zeile eines Imports.
- Dieselbe Kennung gibt es je Betrieb nur einmal, damit ein wiederholter Abgleich nichts doppelt anlegt.
- Die Quelle schreibt man wie bei Haben (`externalSource`) in Kleinbuchstaben, Ziffern, `.`, `-` und `_`.

**projektzeit, Stundensätze**

- Als Person nennt ein Satz nur, wer Projektzeit bucht, kein Gerät (`422 person_unbekannt`).
- Das ist die Reihenfolge, die Kimai für seine Sätze verwendet (Tätigkeit 5, Projekt 3, Kunde 1 Punkt, eine Person einen Punkt mehr, zuletzt der Satz der Person); Soll zählt die Angaben als Bits (Tätigkeit 8, Auftrag 4, Kunde 2, Person 1), sodass auch Kombinationen eine eindeutige Stufe haben.

**projektzeit, Budgets**

- Verglichen wird in ganzen Zahlen (verbraucht × 100 ≥ Budget × Schwelle), ohne Brüche.

**projektzeit, Archivieren statt Löschen**

- Was noch etwas nennt, wird archiviert statt gelöscht: einen Kunden mit Auftrag oder Satz, einen Auftrag oder eine Tätigkeit mit Satz oder Buchung lehnt der Server beim Löschen ab (`409 verwendet`).
- Ein archivierter Kunde bekommt keine neuen Aufträge, ein archivierter Auftrag oder eine archivierte Tätigkeit keine neuen Sätze und keine neuen Buchungen (`409 archiviert`); eine Buchung, die sie schon nennt, bleibt änderbar.

**stoppuhr, Starten und wechseln**

- Die laufende Uhr zeigt Stunden, Minuten und Sekunden (`0:00:12`), damit man sieht, dass sie läuft; der Punkt daneben pulsiert, außer das Gerät bittet um weniger Bewegung.

**stoppuhr, Arbeitstag, Hinweis und Lücken**

- Beispiel (Sandra, 20.11.2026) · gestempelt · gebucht · Hinweis

**stoppuhr, Buchungen ändern bis „abgerechnet“**

- Sie endet nach ihrem Beginn, nicht in der Zukunft und höchstens 24 Stunden danach (`422 spanne`).
- Buchungen derselben Person überschneiden sich nicht (`409 ueberschneidung`); aneinander anschließen dürfen sie.
- `2`, `2:30`, `2,5` oder `2.5`, mehr als 0 und höchstens 24.
- Eine Buchung, die Soll ohne Beginn an die letzte des Tages anhängt, hätte ohne frühere Buchung am Tag keinen Anker, könnte in der Zukunft enden und trüge Zeiten, die niemand eingegeben hat.
- Danach ist die Buchung gesperrt (`409 abgerechnet`), und sie behält den Satz, mit dem sie abgerechnet wurde: den Satz, der an ihrem Arbeitstag gilt, für eine abrechenbare Tätigkeit auf einem Auftrag, sonst keinen.

**auswertung, Stundennachweis**

- Ändern und Löschen lehnt der Server ab (`409 unterschrieben`), abrechnen geht weiter.
- Hat sich zwischen Vorschau und Unterschrift eine Buchung geändert, ist eine dazugekommen oder weggefallen, lehnt der Server die Unterschrift ab (`409 abweichung`); der Kunde sieht die neue Liste und unterschreibt noch einmal.
- Das PDF trägt die Unterschrift als Zeichnung und den SHA-256 seines Inhalts; derselbe Inhalt ergibt dieselbe Datei.

**haben, Übergabe an Haben**

- Soll spricht dafür die dokumentierte REST-API von Haben an (`docs/api.md` in Haben); eine andere Verbindung zwischen den Programmen gibt es nicht.

**haben, Einrichten und übergeben**

- (`kontakte:lesen`) und „Leistungen anlegen“ (`leistungen:schreiben`) anlegen.
- Liegt Haben im eigenen Netz oder läuft es über `http`, gibt der Betreiber die Adresse mit `SOLL_IMPORT_ALLOWED_ORIGINS` frei (Installation). Kunden lesen.
- Soll zeigt die beendeten Buchungen mit ihrem Stand und übergibt auf Knopfdruck alle, die noch fehlen, höchstens 100 auf einmal (Haben nimmt 120 Aufrufe in der Minute je Token an).

**haben, Kunden abgleichen**

- In der [Audit-Kette](../audit-kette.md) stehen die Änderungen eines Laufs zusammen mit dem Eintrag `habenAbgleiche`,
  der den Zeitpunkt des Abgleichs vermerkt, mit demselben Zeitstempel. Der automatische Lauf handelt als `system`, der
  Knopf unter der Person, die ihn drückt.
- Bei eingeschaltetem Abgleich beantwortet Soll das Ändern von Name oder Kundennummer eines verbundenen Kunden mit
  `409 abgeglichen`.

**haben, Was übergeben wird**

- Je Buchung eine Leistung (`POST /api/v1/leistungen`):
- `contactId` · der Kontakt, mit dem der Kunde des Auftrags verbunden ist
- `workedOn` · der Arbeitstag der Buchung
- `minutes` · die ganzen Minuten der Buchung
- `description` · Tätigkeit und Notiz, dazu „Stundennachweis Nr. …“, wenn die Buchung in einem unterschriebenen Nachweis steht; kein Name der Person
- `hourlyRateCents` · der Satz, mit dem die Buchung abgerechnet wurde; ohne Satz („nicht hinterlegt“) fehlt das Feld, und Haben nimmt den Satz des Kunden
- `nonBillable` · `true` für eine Tätigkeit, die der Betrieb nicht abrechnet: Haben führt sie, rechnet sie aber nie ab
- `project` · Auftragsnummer und Name
- `source`, `externalId` · `soll` und die Kennung der Buchung

**haben, Wiederholen: nichts doppelt**

- Weil die Kennung der Buchung `externalId` ist, legt Haben bei einer Wiederholung nichts neu an, sondern antwortet mit dem vorhandenen Eintrag: nach einer verlorenen Antwort, einem zweiten Klick oder einem neuen Versuch nach einem Fehler.
- Eine Buchung über 24 Stunden (eine vergessene Stoppuhr) nimmt Haben nicht an; Soll lehnt sie vor dem Abrechnen ab (`422 zu_lang`), man korrigiert sie zuerst.

**haben, Korrekturen und Stundennachweis**

- Eine übergebene Buchung ist abgerechnet und bleibt gesperrt (`409 abgerechnet`).
