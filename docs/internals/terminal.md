# Terminal

Interna zu [Terminal](../terminal.md); nicht Teil der Website.

## Für Entwickler

Was der Inhaber hier ändert, geht nur mit der Sitzung in der App, nicht mit einem API-Token (403
`nur_sitzung`).

| Aufruf | Wer | Was |
| --- | --- | --- |
| `GET /api/v1/terminal/geraete` | Inhaber | Terminals mit Stand, Lücken und abgelehnten Einträgen ohne Netz (`offline`) |
| `POST /api/v1/terminal/geraete` | Inhaber | neues Terminal mit Kopplungscode (`{ name }`) |
| `DELETE /api/v1/terminal/geraete/:id` | Inhaber | Terminal widerrufen |
| `POST /api/v1/terminal/geraete/:id/entsperren` | Inhaber | Sperre aufheben; die Zählung des Tages bleibt |
| `GET /api/v1/terminal/personen` | Inhaber | wer stempelt, mit PIN und QR-Code ja oder nein |
| `POST`, `DELETE /api/v1/terminal/ausweise/:nutzerId` | Inhaber | QR-Code ausstellen oder entziehen |
| `PUT /api/v1/terminal/pins/:nutzerId` | Inhaber | PIN setzen (409 `pin_vergeben`) |
| `GET /api/v1/terminal/karten` | Inhaber | Karten mit Person, Art und Datum, ohne UID und Schlüssel |
| `POST /api/v1/terminal/karten` | Inhaber | Karte eintragen: `{ nutzerId, art: "uid", uid }` (auch die Nummer aus einem USB-Leser) oder `{ nutzerId, art: "ntag424", uid, meta, datei }` (409 `karte_vergeben`) |
| `DELETE /api/v1/terminal/karten/:karteId` | Inhaber | Karte entziehen |
| `POST /api/v1/kiosk/koppeln` | Tablet | Code gegen Geräte-Token (`{ code }`) |
| `GET /api/v1/kiosk` | Tablet mit Token | Name, Betrieb, Sperre, Schlüssel des Servers für Ausweise ohne Netz (`ausweisSchluessel`) |
| `POST /api/v1/kiosk/erkennen` | Tablet mit Token | `{ pin }`, `{ qr }`, `{ karte, pin }`, `{ sun: { e, c } }` oder `{ beleg }`: Person und Tag, nach `sun` mit `beleg`; 401 mit den übrigen Versuchen, 423 mit dem Ende der Sperre |
| `POST /api/v1/kiosk/stempeln` | Tablet mit Token | `{ ausweis, art }`: erkennt und stempelt |
| `PUT /api/v1/kiosk/schluessel` | Tablet mit Token | `{ schluessel }` (JWK, P-256): öffentlicher Schlüssel der Warteschlange, einmal je Kopplung; 409 `vergeben` bei einem anderen |
| `POST /api/v1/kiosk/offline` | Tablet mit Token | `{ nummer, art, geraetZeitpunkt, gesendetAm, ausweis, signatur }`: ein Eintrag ohne Netz; 201 neu, 200 derselbe noch einmal, 409 `doppelt`, 422 mit Grund (bleibt abgelehnt, auch `gesperrt`), 409 `schluessel_fehlt` (wartet) |
