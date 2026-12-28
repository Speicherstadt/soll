# Dienstplan

Interna zu [Dienstplan](../dienstplan.md); nicht Teil der Website.

## Schnittstelle

Alle Pfade unter `/api/v1/dienstplan`, nur bei eingeschaltetem Modul; jeder Aufruf gilt dem Betrieb
der Sitzung, eine `betriebId` im Inhalt lehnt der Server ab.

| Methode und Pfad | Wer | Was |
| --- | --- | --- |
| `GET /woche?standortId=…&tag=JJJJ-MM-TT` | alle, die planen oder lesen | die Woche um den Tag, mit den Feiertagen des Standorts (`feiertage`: Tag, Name); für Planer mit Entwurf, Personen, Deckung (`deckung`) und Befunden (`befunde`: Regel, Norm, Schwere, Art, Tage, Person, `schichtIds`), sonst nur Veröffentlichtes, `deckung: null` und `befunde: null` |
| `GET`, `POST /vorlagen`; `PUT`, `DELETE /vorlagen/:id` | Inhaber, Planer | Schichtvorlagen |
| `GET /bedarf?standortId=…`, `POST /bedarf`, `DELETE /bedarf/:id` | Inhaber, Planer | Bedarf je Rolle und Wochentag (1 Montag bis 7 Sonntag) |
| `POST /schichten`, `PATCH`, `DELETE /schichten/:id` | Inhaber, Planer | Schichten: `standortId`, `tag`, `beginnMinute`, `endeMinute`, `pauseMinuten`, `rolle`, `nutzerId` (oder `null` für offen), beim Anlegen `vorlageId`; eine Änderung einer veröffentlichten Schicht benachrichtigt die betroffenen Personen |
| `POST /veroeffentlichen` | Inhaber, Planer | `standortId`, `tag`: veröffentlicht die Entwürfe der Woche um den Tag; Antwort `anzahl` (Schichten) und `benachrichtigt` (Personen) |
| `GET`, `POST`, `DELETE /kalender` | alle, die den Plan lesen; `POST` und `DELETE` nur mit Sitzung | der eigene Kalender-Link: `GET` sagt, ob es ihn gibt (`abo` mit `angelegtAm`, `sprache`), `POST` mit `sprache` stellt ihn (neu) aus und antwortet einmal mit `url`, `DELETE` widerruft ihn |
| `GET /tausch` | alle, die den Plan lesen | die Tausche der Schichten, die noch nicht begonnen haben (`tausche`: Status, Schicht, `anbieter`, `an`, `uebernehmer`, `grund`; `befunde` für die übernehmende Person nur für Inhaber und Planer, sonst `null`), die eigenen Schichten, die sich anbieten lassen (`anbietbar`), die Kollegen, die übernehmen können, nur mit Namen (`kollegen`), und `ohneFreigabe`; wer nicht plant, sieht nur eigene Tausche und Angebote, die ihm gelten |
| `POST /tausch` | alle, die den Plan lesen | `schichtId`, `anNutzerId` (oder `null` für alle): bietet eine eigene veröffentlichte Schicht an |
| `POST /tausch/:id/uebernehmen` | wem das Angebot gilt | übernimmt; ohne Freigabe und ohne Verstoß gleich `freigegeben`, sonst `uebernommen` |
| `POST /tausch/:id/freigeben`, `POST /tausch/:id/ablehnen` | Inhaber, Planer | gibt einen übernommenen Tausch frei; lehnt einen offenen mit `grund` ab |
| `DELETE /tausch/:id` | wer angeboten hat | zieht ein Angebot zurück, solange es nicht entschieden ist |
| `PUT /tausch/regel` | Inhaber | `ohneFreigabe`: ob eine Übernahme ohne Freigabe gilt |

Ein Standort, eine Person oder eine Vorlage eines anderen Betriebs ergibt 404
(`standort_unbekannt`, `person_unbekannt`, `vorlage_unbekannt`), eine Uhrzeit, die es nicht gibt,
422 `zeit_gibt_es_nicht`. Beim Tausch ergibt eine Schicht, die nicht veröffentlicht ist oder einem
anderen Betrieb gehört, und ein Angebot an jemand anderen 404 (`unbekannt`), eine fremde Schicht
403 (`nicht_deine`), das eigene Angebot 403 (`nicht_fuer_dich`), eine begonnene Schicht 409
(`abgelaufen`), ein zweites Angebot 409 (`schon_angeboten`), ein entschiedener oder hinfälliger
Tausch 409 (`nicht_offen`, `hinfaellig`) und eine Schicht zur selben Zeit 409 (`ueberschneidung`).

Der Kalender selbst liegt außerhalb der Anmeldung, denn eine Kalender-App hat keine Sitzung:
`GET /api/v1/ics/<token>.ics` antwortet mit `text/calendar`; das Token ist der einzige Schlüssel.

Außerhalb des Moduls Dienstplan, weil auch die Zeiterfassung sie braucht:

| Methode und Pfad | Wer | Was |
| --- | --- | --- |
| `GET`, `PUT /api/v1/betrieb/pruefung` | lesen alle Beschäftigten, ändern der Inhaber | `branche`, `sonntagsausnahme` (1 bis 16), `ausgleichszeitraum` (`sechs_monate`, `24_wochen`), `ausgleichBeginn`; `null` ist die Vorgabe des Gesetzes |
| `GET`, `PUT /api/v1/arbeitszeit/sollquellen` | lesen alle Beschäftigten, ändern der Inhaber (erfordert Modul Arbeitszeit) | `GET` liefert den Verlauf (`quellen`: `{ ab, quelle }[]`) und den frühesten änderbaren Tag (`fruehestens`); `PUT` nimmt `{ ab, quelle }` mit `modell` oder `plan` (`409 monat_gesperrt` für jeden Tag vor `fruehestens`, also in oder vor dem letzten abgeschlossenen Monat, `409 dienstplan_aus` bei abgeschaltetem Modul Dienstplan) |
| `GET`, `PUT /api/v1/personen/:id/angaben` | Inhaber | `geburtsdatum`, `wechselschicht`, `abruf`, `mutterschutz` (Liste von `{ von, bis }`, `bis` leer, solange er läuft); eine Person eines anderen Betriebs ergibt 404 |
 Ein Standort mit Schichten oder Bedarf lässt sich nicht entfernen (409
`verplant`). Jede Änderung steht in der [Audit-Kette](../audit-kette.md).
