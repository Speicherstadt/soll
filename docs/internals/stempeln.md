# Stempeln

Interna zu [Stempeln](../stempeln.md); nicht Teil der Website.

## Für Entwickler

Die Endpunkte liegen unter `/api/v1/arbeitszeit` und sind gesperrt, solange das Modul Arbeitszeit
aus ist:

| Endpunkt | Was | Wer |
| --- | --- | --- |
| `GET /tag?datum=&nutzerId=` | ein Tag: Soll nach R-33, `feiertag` (Name, wenn ein Feiertag das Soll des Modells auf 0 setzt, sonst `null`), `gutschriftMinuten` einer Abwesenheit, Stand (`tagesstand`), Stempelungen, Änderungen, Lücken in den Nummern der Geräte der Person; ohne Datum der laufende Tag | selbst, auch wer nicht mehr stempelt (etwa jetzt Extern), solange Stempelungen da sind, nur lesend (Art. 15 DSGVO); andere: Inhaber, Planer, Lohnbüro, auch für wen nicht mehr stempelt oder ausgeschieden ist (§ 16 Abs. 2 ArbZG) |
| `POST /stempelungen` | `{ art, geraetZeitpunkt?, geraet? }`, Zeitpunkt vom Server; `geraet` ist `{ geraetId, nummer, signatur }` und braucht `geraetZeitpunkt` | selbst |
| `POST /stempelungen/offline` | `{ art, geraetZeitpunkt, gesendetAm, geraet }`, ein Eintrag der Warteschlange; 201 neu, 200 derselbe Eintrag noch einmal, 409 `doppelt`, 422 `signatur` oder `zukunft`, 404 `geraet_unbekannt` | selbst |
| `PUT /geraete/:geraetId` | `{ schluessel }` (JWK, P-256), meldet den öffentlichen Schlüssel eines Geräts an; 201 neu, 200 derselbe, 409 `vergeben` | selbst |
| `POST /stempelungen/nachtrag` | `{ nutzerId?, art, zeitpunkt, grund }` | selbst; andere: Inhaber, Planer |
| `PATCH /stempelungen/:id` | `{ art, zeitpunkt, grund }`, hängt eine neue Zeile an | selbst; andere: Inhaber, Planer |
| `POST /stempelungen/:id/entfernen` | `{ grund }`, hängt eine Entfernung an | selbst; andere: Inhaber, Planer |
| `GET /personen` | wer stempelt, mit dem Modell von heute, dazu mit `frueher: true`, wer nicht mehr stempelt oder ausgeschieden ist, aber Zeiten oder Abwesenheiten hat | Inhaber, Planer, Lohnbüro |
| `PUT /personen/:nutzerId/modell` | `{ modellId, gueltigAb? }` | Inhaber |

Die Tabelle `stempelungen` hat `betrieb_id`, die Person, Art, Zeitpunkt (Server) und Zeitpunkt des
Geräts, Quelle (`app`, `terminal` oder `api` für einen [Zugang zur API](../api.md)), `ersetzt` (die Zeile, die diese ersetzt), `entfernt`, Grund, wer und wann. In Kraft
ist eine Zeile, die keine andere ersetzt und die nichts entfernt. Vor jeder Änderung fragt der
Server `aenderungGesperrt()`, ob sie einen abgeschlossenen Monat der Person ändern würde
([Monatsabschluss](../monatsabschluss.md)). Den laufenden Tag
rechnet `tagesstand()` aus `packages/arbeitszeit`, auf dem Server und in der App mit derselben
Funktion; die App zählt mit der Uhr des Servers weiter.

Zum Stempeln ohne Netz trägt eine Zeile das Gerät (`geraet_id`), seine Nummer (`nummer`, eindeutig
je Betrieb und Gerät), die Signatur und `offline`; `erstellt_am` ist der Empfang beim Server. Die
Tabelle `geraete` hält je Betrieb und Gerät die Person und den öffentlichen Schlüssel, in der
Audit-Kette. Signiert wird der Text aus `stempelNachricht()` in `packages/arbeitszeit`, ein
JSON-Array `["soll/stempel/1", geraetId, nummer, art, geraetZeitpunkt]`; die Signatur ist ECDSA mit
SHA-256 in der Form von WebCrypto (r und s, je 32 Bytes, base64url). `nummernLuecken()` und
`offlineZeitpunkt()` liegen daneben. In der App liegen Schlüssel, Warteschlange und der zuletzt
geladene Tag in IndexedDB (`soll-offline`); Web Locks sorgen dafür, dass zwei Tabs keine Nummer
doppelt vergeben. Der Service Worker hält die ganze App offline, nie die API;
er öffnet sie auch, wenn ein Proxy mit 404, 5xx oder einer leeren Seite antwortet oder drei Sekunden
lang nichts kommt. Danach fragt die App erst nach der Sitzung und dann nach dem Tag; nach jeweils
fünf Sekunden ohne Antwort nimmt sie, was das Gerät sich gemerkt hat. Kommt die Antwort doch noch,
zeigt Heute sie. Ein Tipp liegt sofort in der Warteschlange, auch wenn ein älterer noch im Netz hängt;
antwortet der Server nicht in drei Sekunden, zeigt Heute ihn als wartend.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**stempeln, Der laufende Tag**

- der Zustand mit Uhrzeit („Eingestempelt seit 07:58“, „In Pause seit 12:00“),
- Pause nach 6 Stunden (30 min) oder nach 9 Stunden (45 min), oder nach 6 Stunden am Stück · „Pause fällig in 1:48 · Mindestens 30 Minuten, spätestens ab 13:58“ · § 4 ArbZG

**stempeln, Lücke in der Nummer**

- Auch eine Lücke, die Soll vorher gezeigt hat, verschwindet dann, wenn sie direkt an den entfernten Monat grenzt.
