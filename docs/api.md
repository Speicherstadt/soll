---
title: "REST-API und MCP-Server"
description: >-
  So sprechen Programme und KI-Assistenten mit Soll: persönliche Zugänge mit deinen Rechten,
  OpenAPI-Beschreibung und MCP-Server.
---

# REST-API und MCP-Server

Die App, das Terminal und die Warteschlange am Handy sprechen mit derselben API wie jedes andere
Programm. Ein Programm, eine Tabelle oder ein KI-Assistent ruft sie mit einem **persönlichen
Zugang** auf: einem Token, das eine Person für sich anlegt.

## Zugänge

Unter **Einstellungen → Zugänge zur API** legt jede Person eines Betriebs einen Zugang an, mit einem
Namen und wahlweise einem Ablauf nach 30, 90 oder 365 Tagen. Das Gerät des Terminals hat keine
Zugänge.

- **Einmal sichtbar**: Das Token (`soll_…`) steht nur in der Antwort auf das Anlegen. Soll speichert
  seinen SHA-256 und die ersten neun Zeichen, an denen man es in der Liste wiedererkennt; wer es
  verliert, legt einen neuen Zugang an.
- **Die Rechte der eigenen Rolle, nie mehr**: Ein Token trägt keine Rechte. Bei jedem Aufruf gilt die Rolle, die seine
  Person in diesem Moment im Betrieb hat; es zählt der Moment, in dem die Anfrage vollständig angekommen ist.
    - Wird aus der Mitarbeiterin eine Planerin, darf ihr Token beim nächsten Aufruf, was eine Planerin darf.
    - Wer den Betrieb verlässt, dessen Zugänge gelten nach dem letzten Tag nicht mehr und bei einem Wiedereintritt auch
      nicht wieder; nur ein zurückgenommener [Austritt](anmeldung.md#austritt) stellt sie her.
- **Ein Betrieb**: Ein Token gehört zu dem Betrieb, in dem es angelegt wurde. Wer in zwei Betrieben
  arbeitet, legt in jedem einen eigenen Zugang an.
- **Widerrufen**: Jeder Zugang lässt sich in der Liste widerrufen; danach antwortet die API mit 401.
- **Ablauf**: Ab seinem Ablauf gilt ein Zugang nicht mehr. Soll löscht ihn beim nächsten Lauf, alle
  sechs Stunden ([Löschkonzept](loeschkonzept.md#abgelaufene-zugangsmittel)); danach fehlt er in der Liste.
- **Protokoll**: Anlegen, Widerrufen, das Löschen nach dem Ablauf und der Tag der letzten Nutzung stehen in der
  [Audit-Kette](audit-kette.md), die Nutzung höchstens einmal am Tag. In der
  [Auskunft](pruefexport.md) stehen Name und Daten jedes eigenen Zugangs, nie das Token.
- **Verwalten nur angemeldet**: Zugänge legt man mit der Sitzung in der App an und widerruft sie
  dort; ein Token kann keinen weiteren Zugang anlegen (403 `nur_sitzung`).
    - Dasselbe gilt für alles andere, womit jemand hineinkommt: Einladungen, Rollen, Links zum Zurücksetzen des
      Passworts, Terminals, PINs, QR-Codes und NFC-Karten, Geräte für Erinnerungen und der Zugang zu Haben
      samt dem Ein- und Ausschalten des Kundenabgleichs.
    - Deren Listen darf ein Token weiter lesen, die der Zugänge selbst nicht.

## REST-API

Jede Route unter `/api/v1` nimmt das Token als Kopfzeile, neben der Sitzung der App:

```sh
curl -H "Authorization: Bearer soll_…" https://soll.example/api/v1/arbeitszeit/tag
```

| Antwort | Bedeutung |
| --- | --- |
| 401 `zugang_ungueltig` | Token unbekannt, widerrufen, nach dem Ablauf gelöscht oder älter als die Mitgliedschaft |
| 401 `zugang_abgelaufen` | der Ablauf des Zugangs ist erreicht, der Zugang noch nicht gelöscht |
| 403 `kein_mitglied` | die Person gehört nicht mehr zum Betrieb |
| 403 `keine_berechtigung` | die Rolle darf das nicht |
| 403 `modul_aus` | das Modul der Route ist im Betrieb abgeschaltet |
| 413 `zu_gross` | der Inhalt der Anfrage ist größer als etwa 6,7 MiB (eine Import-Datei darf 5 MiB haben); ab etwa 7,7 MiB lehnt schon der Server ab, mit leerer Antwort |
| 429 `zu_viele_anfragen` | mehr als 120 Aufrufe in der Minute mit diesem Token; `Retry-After` nennt die Sekunden |
| 500 `server_fehler` | unerwarteter Fehler; die Stelle steht im Log des Servers, nicht in der Antwort |

Ein falsches Token wird abgelehnt, auch wenn daneben eine Sitzung mitkommt. Was über ein Token
gestempelt wird, trägt die Quelle `api` statt `app`. Zustandsändernde Aufrufe auf geschützte
`/api/v1`-Routen ohne `Bearer`-Token prüft der Server vorab gegen `Sec-Fetch-Site` (nur
`same-origin`) oder, wenn der Header fehlt, gegen `Origin` beziehungsweise `Referer` auf
`SOLL_URL` (sonst `403` `herkunft_verboten`).

Ohne Anmeldung (Anmelden unter `/api/auth`, Einladung, Passwort-Links, Prüfseite, Koppeln eines Terminals)
nimmt der Server höchstens 64 KiB an (`413` `zu_gross`), unter `/api/auth` auch mit Sitzung.

### OpenAPI

Die Beschreibung aller Routen steht ohne Anmeldung unter **`/api/v1/openapi.json`** (OpenAPI 3.1).
Soll erzeugt sie aus denselben Zod-Schemas, mit denen die Routen ihre Eingaben prüfen; ein Test
liest die Routen aus der App und schlägt fehl, wenn eine ohne Beschreibung bleibt.

### Beispiel: openbuzz

[openbuzz](https://github.com/CARMA-Media/openbuzz) bucht Projektzeit mit einem USB-Drehknopf,
kompatibel mit timeBuzzer: drehen wählt den Auftrag, drücken startet oder wechselt die Stoppuhr, die
LEDs zeigen den Stand in der Farbe des Auftrags.

Das Programm läuft als eigenes Projekt in der Menüleiste von macOS und nutzt nur diese API mit einem persönlichen
Zugang: die Stoppuhr unter `/api/v1/projektzeit/stoppuhr`, Aufträge und Tätigkeiten, und zum Kommen, Gehen und für die
Pause die Stempelungen.

## MCP-Server

Unter **`/mcp`** spricht Soll das [Model Context Protocol](https://modelcontextprotocol.io/) über
Streamable HTTP, ohne Sitzung: Fassung 2026-07-28 mit `server/discover` und die Fassungen
2024-10-07 bis 2025-11-25 mit `initialize`, alle als JSON. Ein KI-Assistent bekommt die Adresse und
das Token als Kopfzeile `Authorization: Bearer soll_…`; eine Sitzung der App gilt hier nicht.

| Werkzeug | Was es tut | Route |
| --- | --- | --- |
| `betrieb_lesen` | Betrieb, eigene Rolle, Module | `GET /api/v1/betrieb` |
| `tag_lesen` | ein Arbeitstag mit Stempelungen, Ist und Befunden | `GET /api/v1/arbeitszeit/tag` |
| `monat_lesen` | ein Monat mit Konto, Befunden und Abschluss | `GET /api/v1/arbeitszeit/monat` |
| `stempeln` | jetzt kommen, gehen oder Pause | `POST /api/v1/arbeitszeit/stempelungen` |
| `kunden_lesen`, `auftraege_lesen`, `taetigkeiten_lesen` | Kunden, Aufträge, Tätigkeiten | `/api/v1/projektzeit/…` |
| `standorte_lesen` | die Standorte | `GET /api/v1/standorte` |
| `dienstplan_woche` | eine Woche im Dienstplan | `GET /api/v1/dienstplan/woche` |

Jedes Werkzeug ruft die REST-API mit demselben Token auf. Es darf also genau, was die Rolle darf,
ein abgeschaltetes Modul antwortet mit `modul_aus`, und es erreicht keinen anderen Betrieb.

- **Fehler:** Eine Ablehnung der API kommt als Fehler des Werkzeugs (`isError`) zurück, damit der Assistent sie lesen
  kann; unerwartete interne Fehler bleiben vor ihm verborgen (`Internal error`).
- **Grenzen:** Jede Anfrage an `/mcp` zählt einmal gegen die Grenze des Tokens; JSON-RPC-Stapel werden mit 400
  abgelehnt, Körper über 4 MiB mit 413.

Der Server prüft, was die Spezifikation verlangt:

- Eine fremde `Origin` bekommt 403.
- In der Fassung 2026-07-28 müssen `MCP-Protocol-Version`, `Mcp-Method` und `Mcp-Name` zum Inhalt passen (sonst 400
  mit `-32020`).
- Eine unbekannte Fassung bekommt 400 (mit `-32022` im 2026-07-28-Pfad beziehungsweise `-32000` für ältere Fassungen)
  und nennt die unterstützten Fassungen.
- `GET` und `DELETE` beantwortet er mit 405: Er hat keinen eigenen Strom und keine Sitzungen.

Projektzeit buchen geht über MCP noch nicht ([#255](https://github.com/Speicherstadt/soll/issues/255)).
