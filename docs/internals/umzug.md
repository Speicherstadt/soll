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
