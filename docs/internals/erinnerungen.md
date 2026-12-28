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

## Ablauf und Web Push

Der Server prüft jede Minute für jeden Betrieb mit dem Modul Arbeitszeit, welche Erinnerung fällig
ist. Das entscheidet er aus den Stempelungen der letzten Tage, dem Stand des Vormonats, den Einstellungen und der
Uhrzeit. Die Pause kommt aus derselben Rechnung wie der nächste Befund auf Heute, auch wenn davor noch 8 Stunden
erreicht werden.

- **Nur einmal:** Bevor eine Erinnerung hinausgeht, wird sie mit Person, Art und Bezug über die Audit-Kette
  vermerkt; ein eindeutiger Index lässt jede nur einmal zu.
- **Wiederholen:** Nimmt sie weder ein Gerät noch der Mailserver an, nimmt Soll den Vermerk zurück und versucht es
  nach 10 Minuten wieder, dann in doppelten Abständen bis höchstens 6 Stunden.
- **Fehler:** Ein Fehler in einem Betrieb steht im Log und hält die anderen nicht auf.
- **Nur wer erreichbar ist:** Wer weder ein Gerät noch eine Mail hat, bekommt die Erinnerung, sobald er ein Gerät
  anmeldet, solange sie noch fällig ist.

### Web Push

Soll spricht Web Push selbst, ohne Bibliothek und ohne Dienst eines Dritten außer dem Push-Dienst
des Browsers:

- **VAPID** (RFC 8292): Beim ersten Start erzeugt die Instanz ein Schlüsselpaar auf P-256. Der
  öffentliche Schlüssel geht an den Browser, der private liegt mit `SOLL_SECRET_KEY` verschlüsselt
  (AES-256-GCM) in der Tabelle `instanzschluessel`, unter der Kennung `instanz` mit einer eigenen
  Audit-Kette.
    - **Anderer Schlüssel:** Startet der Server mit einem anderen `SOLL_SECRET_KEY`, verweigert er den Start, statt
      still ein neues Paar zu erzeugen, das alle angemeldeten Geräte abschneiden würde.
    - **Kontakt (`sub`):** Soll nennt dem Push-Dienst eine `mailto:`- oder `https:`-Adresse, wie RFC 8292 sie
      verlangt; Apple und Mozilla lehnen andere ab.
    - **Welche Adresse:** die aus `SOLL_MAIL_VON`, sonst der Ursprung von `SOLL_URL` (ohne Pfad, Benutzer und
      Passwort), wenn sie mit `https://` beginnt, sonst den Platzhalter `mailto:push@soll.invalid`.
    - Eine Domain mit Umlauten steht im `mailto:` in ihrer ASCII-Form (`xn--…`). Wer möchte, dass ein Push-Dienst ihn
      bei Problemen erreicht, richtet Mail ein.
- **Inhalt** (RFC 8291, `aes128gcm` nach RFC 8188): Titel, Text und Ziel der Benachrichtigung sind
  für das Gerät verschlüsselt; der Push-Dienst liest sie nicht. Die Tests prüfen die Verschlüsselung
  mit den Werten aus Anhang A von RFC 8291.
- **Abo**: Endpunkt und Schlüssel des Geräts liegen verschlüsselt in `push_abos`; wer sie hätte,
  könnte dem Gerät schreiben. Ein Schlüssel, der kein Punkt auf P-256 ist, wird abgelehnt.
    - **Nur Push-Dienste der Browser:** Ein Endpunkt muss `https` sein und liegen bei Google (`fcm.googleapis.com`,
      Chrome und die Browser auf seiner Grundlage), Mozilla (`push.services.mozilla.com`, Firefox), Apple
      (`push.apple.com`, Safari) oder Microsoft (`notify.windows.com`, Edge).
    - **Warum:** Soll schickt an den Endpunkt; jede andere Adresse könnte auf das eigene Netz zielen, auch über einen
      Namen, der dorthin auflöst. Auch vor dem Senden prüft Soll den gespeicherten Endpunkt noch einmal.
    - Ein Browser mit einem anderen Push-Dienst bekommt die Erinnerung per Mail.
    - Antwortet der Push-Dienst mit 404 oder 410, gibt es das Abo nicht mehr, und Soll entfernt es; bei anderen
      Fehlern bleibt es, und die Erinnerung geht per Mail.
- Der **Service Worker** zeigt die Benachrichtigung und öffnet beim Tippen die passende Seite der
  App, nie eine fremde.
