# Erinnerungen

Interna zu [Erinnerungen](../erinnerungen.md); nicht Teil der Website.

## Fälligkeit im Code

Welche Erinnerung fällig ist, entscheidet eine reine Funktion (`faelligeErinnerungen` in
`apps/server/src/modules/erinnerungen/faellig.ts`); die Pause kommt aus derselben Rechnung wie der nächste Befund auf
Heute (`naechstePause` in `packages/arbeitszeit`). Der Vermerk steht in der Tabelle `erinnerungen`.

## Was getestet wird

Ein Ersatz für den Push-Dienst prüft den VAPID-Schlüssel jeder Nachricht und entschlüsselt sie mit
dem Schlüssel des Geräts; ein SMTP-Testserver nimmt die Mails an. Damit zeigen die Tests jede
Erinnerung über beide Wege, auch über die Zeitumstellung, und dass nach jedem Lauf dieselben
Stempelungen in der Datenbank stehen. Playwright meldet ein Gerät mit einem Ersatz für den
Push-Dienst des Browsers an und ab.

## Schnittstelle

Alle Pfade unter `/api/v1/arbeitszeit/erinnerungen`, für jede angemeldete Person, die stempelt:

| Methode und Pfad | Was |
| --- | --- |
| `GET /` | öffentlicher VAPID-Schlüssel, eigene Wünsche, Zeiten des Betriebs, ob Mail möglich ist, Zahl der eigenen Geräte |
| `PUT /wuensche` | `{ ausstempeln, pause, monat, mail }` der eigenen Person |
| `PUT /regeln` | `{ gehenMinuten, pauseVorlauf, monatTag }` des Betriebs, nur der Inhaber |
| `POST /abos` | Abo eines Geräts aus `PushSubscription.toJSON()` mit `sprache`; 201 neu, 200 schon bekannt; nur mit Sitzung |
| `DELETE /abos` | `{ endpoint }`, nur ein eigenes Gerät; 204 oder 404; nur mit Sitzung |
