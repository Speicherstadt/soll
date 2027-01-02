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
| `POST /api/v1/kiosk/koppeln` | Tablet | Code gegen Geräte-Token (`{ code }`), höchstens 60 Aufrufe in der Minute je Adresse (429 `zu_viele`) |
| `GET /api/v1/kiosk` | Tablet mit Token | Name, Betrieb, Sperre, Schlüssel des Servers für Ausweise ohne Netz (`ausweisSchluessel`) |
| `POST /api/v1/kiosk/erkennen` | Tablet mit Token | `{ pin }`, `{ qr }`, `{ karte, pin }`, `{ sun: { e, c } }` oder `{ beleg }`: Person und Tag, nach `sun` mit `beleg`; 401 mit den übrigen Versuchen, 423 mit dem Ende der Sperre |
| `POST /api/v1/kiosk/stempeln` | Tablet mit Token | `{ ausweis, art }`: erkennt und stempelt |
| `PUT /api/v1/kiosk/schluessel` | Tablet mit Token | `{ schluessel }` (JWK, P-256): öffentlicher Schlüssel der Warteschlange, einmal je Kopplung; 409 `vergeben` bei einem anderen |
| `POST /api/v1/kiosk/offline` | Tablet mit Token | `{ nummer, art, geraetZeitpunkt, gesendetAm, ausweis, signatur }`: ein Eintrag ohne Netz; 201 neu, 200 derselbe noch einmal, 409 `doppelt`, 422 mit Grund (bleibt abgelehnt, auch `gesperrt`), 409 `schluessel_fehlt` (wartet) |

## SUN-Nachricht und Geräteschlüssel

Soll unterstützt die Einrichtung aus dem Beispiel in NXP AN12196, Abschnitt 3.4: Die Karte spiegelt
die verschlüsselten PICCData (`e`, 16 Bytes, auch `picc_data`) und den CMAC (`c`, 8 Bytes, auch
`cmac`) in die URL, der CMAC läuft über eine leere Eingabe, ohne verschlüsselte Dateidaten. Soll

1. entschlüsselt die PICCData mit dem SDMMetaReadKey (AES-128-CBC, IV aus Nullen) und erwartet das
   Kennzeichen `C7`: UID aus 7 Bytes und Lesezähler gespiegelt;
2. leitet aus dem SDMFileReadKey den Sitzungsschlüssel ab (AES-CMAC über `3C C3 00 01 00 80`, UID
   und Lesezähler) und prüft damit den CMAC;
3. lehnt einen Lesezähler ab, der nicht größer ist als der zuletzt gesehene: So zählt jede
   Nachricht nur einmal, auch wenn jemand sie mit dem Handy von der Karte abliest und später
   abspielt.

Die Nachricht sagt nicht, von welcher Karte sie stammt; Soll versucht die Schlüssel jeder NTAG 424
DNA des Betriebs. Eine Karte im Modus „Random ID“ geht deshalb auch; ihre echte UID kommt dann aus
der Einrichtung der Karte, denn das Handy liest nur die zufällige.

Nach dem Erkennen gibt der Server dem Terminal einen Beleg, der 20 Sekunden und nur an diesem Terminal gilt: Mit ihm
stempelt der Tipp auf Kommen, Pause oder Gehen, denn die Nachricht selbst ist dann schon verbraucht.

Eine unbekannte Karte, eine falsche PIN zur Karte und eine gefälschte oder wiederholte Nachricht
zählen wie eine falsche PIN zur [Sperre](../terminal.md#sperre) und stehen in der Audit-Kette; das Terminal sagt in
allen Fällen dasselbe, damit niemand am Tablet erfährt, was an seiner Karte nicht stimmte.

## Stempeln ohne Netz am Terminal

Was dabei auf dem Tablet liegt und wie der Server es prüft:

- **Schlüssel des Tablets**: Beim ersten Start nach der Kopplung erzeugt das Tablet einen
  ECDSA-Schlüssel (P-256) mit WebCrypto, den der Browser nicht herausgibt. Den öffentlichen Teil meldet es beim
  Server an, einmal je Kopplung; ein vorher gekoppeltes Tablet tut das beim nächsten Start.
- **Jeder Eintrag** trägt eine fortlaufende Nummer je Terminal und eine Signatur über Nummer, Art, Zeit des Tablets
  und Ausweis.
- **Ausweis nur verschlüsselt**: PIN, QR-Wert, Karte mit PIN oder SUN-Nachricht stehen auf dem
  Tablet nur verschlüsselt mit einem öffentlichen Schlüssel des Servers (ECIES: ECDH auf P-256,
  HKDF-SHA-256, AES-256-GCM).
    - Sie sind auf dieselbe Länge aufgefüllt, so dass niemand am Tablet eine PIN oder auch nur ihre Länge lesen kann.
    - Den Schlüssel leitet der Server aus `SOLL_SECRET_KEY` ab.
- **Beim Übertragen** prüft der Server die Signatur mit dem angemeldeten Schlüssel, erkennt die
  Person mit dem entschlüsselten Ausweis wie am Terminal mit Netz und stempelt für sie:
    - Quelle „Terminal“, das Terminal, als **offline** markiert, zur Zeit des Tablets, verschoben um die
      Abweichung seiner Uhr beim Senden (wie [ohne Netz am Handy](../stempeln.md)).
- **Falsche Eingaben ohne Netz:** Eine falsche PIN oder Karte zählt zur [Sperre](../terminal.md#sperre) und steht in der
  Audit-Kette. Die kurzen Wartezeiten der Sperre halten Einträge ohne Netz nicht auf.
- **Nach dem zwanzigsten falschen Versuch** des Tages lehnt der Server eine PIN (auch mit Karte) ungeprüft als
  „gesperrt“ ab, QR-Code und NTAG 424 DNA prüft er weiter. So hält niemand mit Rateversuchen ohne Netz die echten
  Stempelungen dahinter auf.
- **SUN-Nachricht**: Jede zählt nur einmal, auch aus der Warteschlange. Wurde die Karte
  inzwischen mit Netz gelesen, gilt die ältere Nachricht als Wiederholung; der Inhaber sieht den
  Eintrag als abgelehnt und trägt die Stempelung nach.
    - Damit das am selben Tablet nicht passiert, überträgt es zuerst, was wartet, bevor es eine Karte mit Netz
      erkennt. Ohne Netz geht die Nachricht gleich in die Warteschlange.
    - Bleibt die Antwort des Servers auf eine aufgelegte Karte aus, bittet das Terminal, die Karte noch einmal
      aufzulegen: Die erste Nachricht kann der Server schon gezählt haben, die nächste ist neu.
- **Ausweis an seinen Eintrag gebunden**: Ein verschlüsselter Ausweis öffnet sich nur in dem
  Eintrag (Terminal, Nummer, Art, Zeit), für den er getippt wurde; aus der Ablage des Tablets lässt
  er sich nicht in einen neuen Eintrag übernehmen.
- **Antwort verloren**: Hat der Server eine Stempelung mit Netz gemacht, aber das Tablet die Antwort
  nicht bekommen, legt das Tablet sie in die Warteschlange.
    - Beim Übertragen erkennt der Server dieselbe Stempelung und macht keine zweite: dieselbe Person und Art vom
      Terminal binnen einer Minute oder, bis zu einer Stunde lang, mit derselben Tippzeit.
    - Kam der Aufruf mehr als eine Minute nach dem Tipp an, korrigiert der Server die Stempelung auf die Zeit des
      Tipps; die Korrektur steht wie jede mit Grund in den Änderungen des Tages.
- **Derselbe Eintrag zweimal** ergibt eine Stempelung; ein anderer Inhalt unter einer schon
  vergebenen Nummer wird abgelehnt.
- **Was der Inhaber sieht**: Unter **Einstellungen → Terminal** steht bei jedem Terminal jeder
  Eintrag, den der Server nicht angenommen hat, mit Grund, und jede Lücke in den Nummern.
    - Gründe: PIN, Karte oder QR-Code unbekannt, Ausweis nicht lesbar, Terminal bis Mitternacht gesperrt, Monat schon
      abgeschlossen.
    - Ohne Netz kann das Tablet eine falsche PIN nicht erkennen; die Person sieht „gespeichert“, der Inhaber später
      die Ablehnung und trägt die Stempelung bei Bedarf mit Grund nach.
- **Nach einem [Austritt](../anmeldung.md#austritt)** zählt, wann gestempelt wurde, nicht wann übertragen:
  Einträge bis zum Ende des letzten Tages gelten, spätere lehnt der Server als unbekannt ab.
- **Entkoppeln** wirkt auch hier: Ein widerrufenes Terminal überträgt nichts mehr, auch nicht, was noch wartet.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**terminal, PIN und QR-Code**

- Ein Browser ohne `BarcodeDetector` zeigt nur das Ziffernfeld.

**terminal, NFC-Karten**

- Diese Karte erzeugt bei jedem Lesen eine neue, signierte Nachricht (SUN, „Secure Unique NFC“) in ihrer Adresse, etwa `https://…?e=…&c=…`.

**terminal, Web NFC**

- Das Terminal liest Karten mit Web NFC (`NDEFReader`).

**terminal, Sperre**

- Richtige Eingaben heben nichts auf, sonst könnte jemand am Tablet zwischen zwei Rateversuchen die eigene PIN tippen. Entsperren:

**terminal, Ohne Netz**

- Kommt der abgebrochene Aufruf später doch noch an, bleibt es bei einer Stempelung:
