# Umzug aus anderen Tools

Interna zu [Umzug aus anderen Tools](../umzug.md); nicht Teil der Website.

**Quellen und Annahmen**: Die Seiten der Anbieter waren nicht erreichbar. Gebaut ist nach
öffentlichen Projekten, die die APIs benutzen oder beschreiben, genannt in Code und Tests:
Papershifts eigenes `Papershift/hosted_pages_template`, `maluramichael/papershift-cli`,
`bestit/bamboohr-connector` und `HelpCode-ai/anythingmcp` für Papershift;
`borgels/mcp-server-planday` (nach Plandays OpenAPI-Dokumenten) und
`mindcloud-inc/universal-api-reference` für Planday; `mztechnik/hacs-crewmeister` und
`HelpCode-ai/anythingmcp` für Crewmeister. Was keine Quelle belegt, ist eine Annahme: bei
Papershift der Name eines Mitarbeiters (`name`, sonst Vor- und Nachname) und dass `confirmed_at` die
Bestätigung einer Abwesenheit ist; bei Planday die Pausen der Stempeluhr (`startDateTime`,
`endDateTime`); bei Crewmeister, dass eine Schicht mit `publishedShiftId` der Entwurf einer
veröffentlichten ist. Die geplante Pause einer Crewmeister-Schicht nennt keine Quelle, sie kommt
nicht mit (0 Minuten). Echte, anonymisierte Abrufe ergänzen Menschen.

**Quellen und Annahmen**: Gebaut nach Toggls OpenAPI-Dokument der API v9 (`engineering.toggl.com`),
Clockifys OpenAPI-Dokument „Clockify API v1“ (`docs.clockify.me`) sowie den Spaltenbeschreibungen
des Detailed Report beider Anbieter. Was keine Quelle belegt, ist eine Annahme: dass der
CSV-Export in der eingestellten Profilzeitzone (`Europe/Berlin`) vorliegt und aufeinanderfolgende
Einträge durch Abrunden von Beginn und Ende auf die ganze Minute lückenlos anschließen.

**Felder**: Jede übernommene Stempelung, Abwesenheit, jeder Kunde und Auftrag trägt `extern_quelle` und `extern_id`;
jeder Import ist eine nur angefügte Zeile in `importe`, ein nachgetragener Abschluss eine Zeile in `monatsabschluesse`.
Die Originaldatei liegt inhaltsadressiert unter `dateien/` (`@speicherstadt/gobd-kern`). Zugang anderer Rollen: `403`,
Zuordnung auf fremde Betriebe: `422`, Projekt ohne Kunden: `kunde_fehlt`.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**umzug, Nachvollziehbar**

- Die Originaldatei liegt unverändert im Datenverzeichnis unter `dateien/` in einem Ordner nach ihrem SHA-256 (inhaltsadressiert, mit `@speicherstadt/gobd-kern`).
- Werkzeug, SHA-256, Name und Größe der Datei, die Zuordnung, was dabei herauskam, wer und wann.

**umzug, Abgeschlossen bleibt abgeschlossen**

- Eine Nachtschicht vom 30.9. auf den 1.10. mit einer Pause nach Mitternacht übernimmt Soll ganz oder gar nicht, nie zur Hälfte.

**umzug, Soll-CSV**

- Typ · `zeit`, `abwesenheit`, `kunde`, `projekt` oder `saldo` (auch `time`, `absence`, `customer`, `project`, `balance`)

**umzug, Salden zum Stichtag**

- Übernommen wird jeder Saldo als Anpassung der Konten mit dem Grund „übernommen aus Soll-CSV (Import …)“, dem Import und der Kennung (`<Kennung>/ueberstunden`, `<Kennung>/urlaub`), vor den Monaten, die das alte Tool abgeschlossen hatte:
- Kimai führt in seiner API kein Konto, und wie Clockodo seine Jahresberichte rechnet (`userreports`), legt seine Beschreibung nicht so fest, dass Soll die Zahl ohne Raten übernehmen könnte.

**umzug, Excel/CSV mit freien Spalten**

- Dieselbe Spalte darf Datum und Beginn sein, wenn sie beides enthält (`01.09.2026 07:00`).
- Im ersten Schritt liegen eine Vorlage als `soll-zeiten.xlsx` und als `soll-zeiten.csv` zum Herunterladen bereit.
- Dauer wie `7,33` Stunden (439,8 Minuten) ergibt ohne Ende 440 Minuten.
- Hat die Tabelle keine Kennungsspalte, ist die Kennung einer Zeile der SHA-256 über Person, Tag, Beginn, Ende und Pause, wie Soll sie gelesen hat – nicht über die Datei und nicht über die Zeilennummer.

**umzug, So holst du die Daten**

- Daraus wird eine Datei (`clockodo-<von>-<bis>.jsonl`), die durch Vorschau, Probelauf und Übernahme geht wie eine hochgeladene und bei der Übernahme unter ihrem SHA-256 aufbewahrt wird.
- Als Datei liest Soll die CSV-Datensicherung der Einträge aus Clockodo (eine Zeile je Eintrag, Kopfzeile auf Englisch wie `Id`, `Co-worker Id`, `Begin (UTC)`, `End (UTC)`).

**umzug, Kimai**

- Soll holt die Daten selbst über die REST-API von Kimai (gebaut nach dem Quelltext von Kimai 2.73, `src/API/`):

**umzug, So holst du die Daten**

- Für eine ältere Kimai ohne API-Token gibt es das Feld *Benutzername*: dann geht das API-Passwort als `X-AUTH-TOKEN` mit dem Benutzernamen als `X-AUTH-USER` mit (Kimai 2.73 lehnt das ab).
- Soll ruft nur `https`-Adressen ohne Benutzer und Passwort ab, und nur, wenn jede Adresse, die der Name im DNS ergibt, öffentlich ist (keine Adresse im eigenen Netz, kein Loopback, kein Link-local wie `169.254.169.254`).
- `SOLL_IMPORT_ALLOWED_ORIGINS=https://kimai.intern` (mehrere mit Komma; siehe Installation).

**umzug, Das kommt mit**

- Kunde, Projekt · Kunde und Auftrag mit Name und Nummer (`number`)
- Zeitbuchung · Arbeitsstücke: die Pause (`break`) liegt in der Mitte der Buchung; Stücke einer Person, die sich berühren oder überschneiden, werden eine Zeit mit Kommen und Gehen, die Lücke dazwischen ist die Pause, wie gebucht; dazu je Stück eine Buchung der Projektzeit

**umzug, MOCO**

- `GET /users`, `/users/presences`, `/schedules`).

**umzug, So holst du die Daten**

- Soll ruft nur `https://<firma>.mocoapp.com/api/v1` ab, nie eine andere Adresse, und folgt Seite für Seite dem `Link`-Kopf, solange er auf dieselbe Liste zeigt.
- Den Schlüssel speichert Soll nicht, er steht in keinem Protokoll, keiner Antwort und nicht in der Datei (`moco-<von>-<bis>.jsonl`).

**umzug, Das kommt mit**

- Offene Anträge führt MOCO getrennt (`/users/absence_requests`), sie kommen nicht mit.
- Arbeitszeiten („User Presences“) gibt MOCO laut Beschreibung (Abschnitt „Impersonation“) nur für den angemeldeten Benutzer heraus, die Liste `GET /users/presences` nimmt aber eine `user_id`.
- MOCO erlaubt 120 Anfragen in 2 Minuten.

**umzug, Papershift, Planday und Crewmeister**

- Die Adressen sind fest (`app.papershift.com`, `openapi.planday.com` und `id.planday.com`, `api.crewmeister.com`), du gibst keine ein.

**umzug, So holst du die Daten**

- Papershift · API-Schlüssel · Einstellungen → API (die API ist bei Papershift ein Zusatz); Papershift verlangt ihn als `api_token` in der Adresse
- Planday · App-ID und Token · Einstellungen → Integrationen → API-Zugang: eine App, die Mitarbeiter, Schichten, Stempeluhr und Abwesenheiten lesen darf; Soll tauscht das Token bei `id.planday.com` gegen ein Zugriffstoken

**umzug, Das kommt mit**

- Mitarbeiter (Papershift `users`, Planday `employees` auch ehemalige, Crewmeister `members`) · Person der Zuordnung mit ihrem Namen; zwei gleiche Namen mit der Kennung in Klammern
- Gestempelte Zeit (Papershift `working_sessions`, Planday Stempeluhr, Crewmeister Stempel) · Arbeitsstücke um die gestempelten Pausen; die Stücke einer Person, die sich berühren, werden eine Zeit mit Kommen und Gehen, die Lücke ist die Pause, wie gestempelt
- Papershift: die Pausen einer Arbeitszeit mit ihren Zeitpunkten (`breaks`); kennt Papershift nur ihre Länge (`break_duration`, Sekunden), liegt sie in der Mitte.
- Crewmeister: eine Kette von Stempeln (`chainStartStampId`), Arbeit von `START_WORK` bis zum nächsten Stempel; ungültige Stempel zählen nicht.
- Abwesenheiten: nur genehmigte (Papershift bestätigt, Planday `Approved`, Crewmeister `APPROVED`); beantragte nennt der Probelauf mit Zeile als „nicht genehmigt“, abgelehnte und zurückgezogene kommen gar nicht.
- Die Art heißt wie beim Anbieter: bei Papershift und Crewmeister die eigenen Arten, bei Planday `Vacation`, `Absence`, `Flextime` oder `Accrued`.

**umzug, Toggl Track und Clockify**

- Beide Wege erzeugen dieselben Kennungen (Person, Beginn und Ende auf die Minute als SHA-256), sodass ein CSV-Export der älteren Monate und ein API-Abruf der letzten Wochen einander als „schon da“ erkennen und nichts doppelt anlegen.

**umzug, So holst du die Daten**

- Stelle im Profil vorher als Datumsformat `JJJJ-MM-TT` oder `TT.MM.JJJJ` ein; Datumsangaben mit `/` (wie `09/01/2026`) lehnt Soll mit Zeile ab, weil Monat und Tag nicht eindeutig sind.
- Die API v9 (`api.track.toggl.com`) liefert höchstens die letzten 89 Tage; ältere Zeiten lädst du als CSV-Export. Clockify:
- Soll ruft Seiten nacheinander ab und nur so weit, wie `Last-Page` angibt, und fragt Aufgaben nur für die Projekte ab, deren Zeiten im Zeitraum eine nennen.
