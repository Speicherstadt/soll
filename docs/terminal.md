---
title: Terminal
description: >-
  Ein Tablet oder PC am Eingang wird zum Terminal: koppeln mit einem Code, stempeln mit PIN, QR-Code,
  NFC-Karte oder USB-Leser, auch ohne Netz, Sperre nach falschen Versuchen, Neuladen von selbst.
---

# Terminal

Ein Tablet im Querformat (1280 × 800) am Eingang wird zum Terminal. Wer dort stempelt, braucht kein
eigenes Handy und keine Anmeldung: Die PIN, ein QR-Code oder eine NFC-Karte erkennt die Person, ein
Tipp stempelt. An einem PC liest ein [USB-Leser](#usb-leser) auch Transponder ohne NFC.
Das Terminal ist ein Modul; der Inhaber schaltet es unter Einstellungen ein. Ist es aus, lehnt der
Server jeden Aufruf des Terminals ab.

![Das Terminal im Querformat: Uhr, Betrieb und das Feld für die PIN](assets/screenshots/terminal-light-terminal.png#only-light)
![Das Terminal im Querformat: Uhr, Betrieb und das Feld für die PIN](assets/screenshots/terminal-dark-terminal.png#only-dark)

## Koppeln

1. Unter **Einstellungen → Terminal** gibt der Inhaber dem Terminal einen Namen (etwa „Eingang“)
   und erzeugt einen Code aus acht Zeichen, etwa `K7QM-4WZD`.
2. Auf dem Tablet öffnet er `/terminal` der eigenen Instanz und gibt den Code ein.

Der Code gilt **10 Minuten und einmal**; die Zeichen 0, O, 1 und I kommen nicht vor, Groß- und
Kleinschreibung und der Strich zählen nicht. Das Tablet tauscht ihn gegen ein Geräte-Token und
behält es im Browser. Soll speichert Code und Token nur als Hash. Mit dem Token darf das Tablet
Personen erkennen und für sie stempeln, sonst nichts: keine Zeiten lesen, keine Mitglieder, keine
Einstellungen.

Unter Einstellungen steht jedes Terminal mit seinem Stand. **Entkoppeln** sperrt es sofort,
nach einer Rückfrage; das Tablet zeigt beim nächsten Aufruf wieder die Kopplung. Hat es Stempelungen
ohne Netz gespeichert, warte mit dem Entkoppeln, bis sie übertragen sind.

## PIN und QR-Code

Die Tabelle **PIN und QR-Code** unter Einstellungen zeigt alle, die stempeln.

- **PIN**: 6 bis 8 Ziffern, gesetzt vom Inhaber. Am Terminal erkennt die PIN die Person allein,
  deshalb gibt es jede PIN im Betrieb nur einmal; eine schon vergebene lehnt Soll ab. Gespeichert
  wird sie nur als Hash, nie im Klartext.
- **QR-Code**: ein Zufallswert, den der Inhaber ausstellt und gleich ausdruckt. Soll speichert nur
  seinen Hash und zeigt ihn nicht noch einmal; für eine verlorene Karte stellt der Inhaber einen
  neuen aus, der den alten ungültig macht, oder er entzieht ihn.

Am Terminal hält die Person ihren QR-Code vor die Frontkamera. Das Bild bleibt auf dem Tablet und
wird weder gespeichert noch gesendet; weiter geht nur der gelesene Text, und die Kamera geht aus,
sobald er gelesen ist. Fotos, Fingerabdrücke oder Standorte nimmt Soll beim Stempeln nie. Ein
Browser ohne `BarcodeDetector` zeigt nur das Ziffernfeld.

## NFC-Karten

Unter **Einstellungen → NFC-Karten** trägt der Inhaber mit **Karte eintragen** eine Karte für eine
Person ein. Es gibt zwei Arten:

- **Einfache Karte** (etwa MIFARE Classic, NTAG 213/215/216 oder ein Mitarbeiterausweis): Soll kennt
  nur ihre UID, die Seriennummer des Chips. Eine UID lässt sich mit jedem Handy auslesen und auf eine
  andere Karte kopieren, deshalb erkennt eine einfache Karte die Person **nur zusammen mit ihrer
  PIN**: Karte auflegen, dann die PIN der Person eingeben. Die PIN einer anderen Person zur Karte ist
  ein falscher Versuch. Die Karte allein lehnt der Server ab, auch wenn ein Gerät sie ohne PIN
  schickt.
- **NTAG 424 DNA**: Diese Karte erzeugt bei jedem Lesen eine neue, signierte Nachricht (SUN, „Secure
  Unique NFC“) in ihrer Adresse, etwa `https://…?e=…&c=…`. Soll prüft sie mit den Schlüsseln der
  Karte und erkennt die Person **allein**, ohne PIN. Der Inhaber gibt dafür UID, SDMMetaReadKey und
  SDMFileReadKey ein, mit denen die Karte eingerichtet wurde. Die UID einer NTAG 424 DNA hat immer
  7 Bytes; nur diese Länge steht in der SUN-Nachricht, eine andere lehnt Soll beim Eintragen ab.

Die UID speichert Soll nur als Kennung mit einem geheimen Schlüssel (wie die PIN), die beiden
Schlüssel einer NTAG 424 DNA nur verschlüsselt; die Liste zeigt Name, Art und Datum, nie UID oder
Schlüssel. Jede UID gibt es unter den Karten in Gebrauch im Betrieb einmal. Schlüssel aus lauter Nullen, der Zustand ab Werk,
lehnt Soll ab: Sie kennt jeder.

**Entziehen** sperrt eine Karte sofort und löscht ihre Schlüssel, auch aus den gespeicherten
Inhalten der [Audit-Kette](audit-kette.md): Die Glieder der Karte bleiben, die Kette prüft weiter
fehlerfrei. Wird dieselbe Karte später wieder eingetragen, ist sie eine neue Karte der neuen Person:
Die entzogene bleibt mit ihrem Verlauf bei der Person, die sie vorher hatte, auch in deren Auskunft.
Der Lesezähler bleibt: Eine Nachricht, die die Karte vorher erzeugt hat, gilt auch danach nicht.

### Die SUN-Nachricht prüfen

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
der Einrichtung der Karte, denn das Handy liest nur die zufällige. Nach dem Erkennen gibt der
Server dem Terminal einen Beleg, der 20 Sekunden und nur an diesem Terminal gilt: Mit ihm stempelt
der Tipp auf Kommen, Pause oder Gehen, denn die Nachricht selbst ist dann schon verbraucht.

Eine unbekannte Karte, eine falsche PIN zur Karte und eine gefälschte oder wiederholte Nachricht
zählen wie eine falsche PIN zur [Sperre](#sperre) und stehen in der Audit-Kette; das Terminal sagt in
allen Fällen dasselbe, damit niemand am Tablet erfährt, was an seiner Karte nicht stimmte.

### Web NFC

Das Terminal liest Karten mit Web NFC (`NDEFReader`). Das kann heute nur Chrome auf Android, über
HTTPS und solange die Seite sichtbar ist. Beim ersten Mal fragt Chrome nach der Erlaubnis und will
dafür einen Tipp: Dann zeigt das Terminal **Karten lesen einschalten**. Ein Browser ohne Web NFC
bleibt bei PIN, QR-Code und [USB-Leser](#usb-leser). Liest das Tablet Karten, steht links „Karte
auflegen oder PIN eingeben“.

## USB-Leser { #usb-leser }

An einem PC mit Chrome, Edge oder Firefox liest das Terminal auch Transponder, die kein NFC sprechen,
etwa [EM4100](https://www.priority1design.com.au/em4100_protocol.html) mit 125 kHz am Schlüsselbund.
Dafür genügt ein USB-Leser, der die Nummer wie eine Tastatur tippt. Ein Treiber oder eine Einstellung
im Browser ist nicht nötig, Leser mit serieller Schnittstelle gehen nicht.

**PIN ist Pflicht.** Für Soll ist der Transponder eine [einfache Karte](#nfc-karten): Seine Nummer
lässt sich kopieren und sogar von Hand tippen. Er erkennt die Person deshalb nur zusammen mit ihrer
PIN: Transponder auflegen, dann die PIN eingeben. [Sperre](#sperre), Audit-Kette und Stempeln
[ohne Netz](#ohne-netz) sind dieselben.

**Eintragen**: unter **Einstellungen → NFC-Karten → Karte eintragen** den Transponder auf den Leser
legen, die Person prüfen und speichern. Das Enter des Lesers speichert noch nicht.

**Formate**: Soll rechnet die Nummer nicht um. Tippt ein anderer Leser denselben Transponder anders,
erkennt Soll ihn dort nicht; alle Leser im Betrieb brauchen dasselbe Format. Ein EM4100 trägt 40 Bit,
also 10 Hex-Zeichen oder höchstens 13 Ziffern; die kürzeren Formate lassen die vorderen Bytes weg.

| Format | Beispiel für denselben Transponder |
| --- | --- |
| dezimal, 10 Ziffern | `0040856714` |
| dezimal ohne führende Nullen, 6 bis 13 Ziffern | `40856714` |
| dezimal, 8 Ziffern | `07302282` |
| hexadezimal, 10 Zeichen | `01026f6c8a` |
| hexadezimal, 8 Zeichen | `026f6c8a` |

Auch Nummern mit 14 oder 20 Hex-Zeichen gehen, etwa von einem USB-Leser für NFC-Karten. Groß- und
Kleinschreibung, Leerzeichen, Striche und Doppelpunkte zählen nicht.

**Leser oder Mensch**: Das Terminal unterscheidet beide am Tempo. Mindestens sechs Zeichen mit
höchstens 50 Millisekunden Abstand kommen vom Leser; das Enter danach ist üblich, aber nicht nötig.
Menschen tippen im Schnitt
[nicht schneller als etwa 60 Millisekunden](https://www.pokristensson.com/pubs/DhakalEtAlCHI2018.pdf).
Was langsamer oder kürzer ist, gilt als von Hand getippt und geht an die PIN. Deshalb den Leser so
einstellen:

- **Abstand** zwischen zwei Tasten („Key Interval“ oder ähnlich), auch vor dem Enter, deutlich unter
  50 Millisekunden, etwa 10 bis 30;
- **führende Nullen** mitsenden, sonst kann eine Nummer weniger als sechs Zeichen haben.

## Stempeln

Nach dem Erkennen sieht die Person ihren Namen, ihren Zustand, Soll und Ist des Tages, den nächsten
Befund mit Norm und dieselben Knöpfe wie unter [Heute](stempeln.md): Kommen, oder Pause starten
beziehungsweise Pause beenden und Gehen. Ohne Tipp geht das Terminal nach 15 Sekunden zurück zur
Uhr, nach dem Stempeln nach 5 Sekunden. Es zählt die Uhr des Servers. Die Stempelung gehört der
Person, trägt die Quelle „Terminal“ und das Terminal und steht in der
[Audit-Kette](audit-kette.md); die Person sieht sie unter Heute und Zeiten wie jede andere.

## Sperre

Falsche PINs, QR-Codes und Karten zählt das Terminal je Kalendertag. Nach je **fünf falschen** wartet es
eine Minute, dann zwei, dann vier; nach dem **zwanzigsten falschen Versuch** eines Tages bleibt es bis
Mitternacht gesperrt. Eine erkannte Person hebt nichts davon auf, sonst könnte jemand am Tablet
zwischen zwei Rateversuchen die eigene PIN tippen. So prüft ein Terminal höchstens 20 falsche PINs am
Tag. Jeder Versuch steht in der Audit-Kette, und der Inhaber sieht unter Einstellungen, bis wann ein
Terminal gesperrt ist, und hebt die Sperre dort mit **Entsperren** auf; auch das steht in der
Audit-Kette. Die Zählung des Tages bleibt dabei: Nach fünf weiteren falschen Versuchen ist das
Terminal wieder bis Mitternacht gesperrt, Entsperren schenkt also keinen neuen Tag zum Raten. Ein
gesperrtes Terminal fragt alle 15 Sekunden beim Server nach, ob es entsperrt oder entkoppelt wurde.

## Wach und von selbst gesund

- **Wake Lock**: Das Terminal hält den Bildschirm an, solange die Seite offen ist.
- **Neuladen**: Nach einem Fehler sagt das Terminal, dass es neu startet, und lädt nach fünf
  Sekunden neu. Fällt das Netz aus, zeigt es das; kommt das Netz zurück, lädt es sofort neu.
- **Neue Version**: Das Terminal fragt jede Stunde danach und lädt sie, sobald niemand
  davorsteht: keine erkannte Person, keine Karte und seit 30 Sekunden keine getippte Ziffer.
- **Kamera**: Ohne erkannten QR-Code geht sie nach einer Minute aus.

## Ohne Netz

Fällt das Netz aus oder antwortet der Server nicht, stempelt das Terminal weiter; eine Antwort, die
nach 15 Sekunden nicht da ist, gilt als „ohne Netz“, ebenso die Fehlerseite eines Reverse Proxys,
solange Soll neu startet. Kommt der abgebrochene Aufruf später doch noch an, bleibt es bei einer
Stempelung: Der Server erkennt denselben Tipp an der Zeit des Tablets. Links unter dem
Namen steht immer der Stand: **Verbunden** oder **Ohne Netz**, wie viele Stempelungen auf die
Übertragung warten und wann zuletzt eine übertragen wurde.

Ohne Netz nimmt das Terminal PIN, QR-Code und NFC-Karte an wie sonst. Wer die Person ist, weiß aber
nur der Server: Das Terminal zeigt deshalb keinen Namen und keinen Stand, sondern **Keine Verbindung
zum Server** und die Knöpfe **Kommen**, **Pause starten** und **Gehen** (nach der Pause wieder
Kommen). Nach dem Tipp steht dort „Kommen um 07:58 gespeichert“; die Stempelung wartet auf dem
Tablet. Kommt das Netz zurück, überträgt das Terminal von selbst, was wartet, in der Reihenfolge der
Nummern; es versucht es auch alle 30 Sekunden. Soll stempelt dabei nie selbst: Es wartet nur, was
jemand getippt hat.

Was dabei auf dem Tablet liegt und wie der Server es prüft:

- **Schlüssel des Tablets**: Beim ersten Start nach der Kopplung erzeugt das Tablet einen
  ECDSA-Schlüssel (P-256) mit WebCrypto, den der Browser nicht herausgibt, und meldet den
  öffentlichen Teil beim Server an, einmal je Kopplung; ein Tablet, das schon vorher gekoppelt war,
  tut das beim nächsten Start. Jeder Eintrag trägt eine fortlaufende Nummer je Terminal und eine
  Signatur über Nummer, Art, Zeit des Tablets und Ausweis.
- **Ausweis nur verschlüsselt**: PIN, QR-Wert, Karte mit PIN oder SUN-Nachricht stehen auf dem
  Tablet nur verschlüsselt mit einem öffentlichen Schlüssel des Servers (ECIES: ECDH auf P-256,
  HKDF-SHA-256, AES-256-GCM), auf dieselbe Länge aufgefüllt, so dass niemand am Tablet eine PIN
  oder auch nur ihre Länge lesen kann. Den Schlüssel leitet der Server aus `SOLL_SECRET_KEY` ab.
- **Beim Übertragen** prüft der Server die Signatur mit dem angemeldeten Schlüssel, erkennt die
  Person mit dem entschlüsselten Ausweis wie am Terminal mit Netz und stempelt für sie: Quelle
  „Terminal“, das Terminal, als **offline** markiert, zur Zeit des Tablets, verschoben um die
  Abweichung seiner Uhr beim Senden (wie [ohne Netz am Handy](stempeln.md)). Eine falsche PIN oder
  Karte zählt zur [Sperre](#sperre) und steht in der Audit-Kette. Die kurzen Wartezeiten der Sperre
  halten Einträge ohne Netz nicht auf; nach dem zwanzigsten falschen Versuch des Tages lehnt der
  Server eine PIN (auch mit Karte) ungeprüft als „gesperrt“ ab, QR-Code und NTAG 424 DNA prüft er
  weiter. So hält niemand mit Rateversuchen ohne Netz die echten Stempelungen dahinter auf.
- **SUN-Nachricht**: Jede zählt nur einmal, auch aus der Warteschlange. Wurde die Karte
  inzwischen mit Netz gelesen, gilt die ältere Nachricht als Wiederholung; der Inhaber sieht den
  Eintrag als abgelehnt und trägt die Stempelung nach. Damit das am selben Tablet nicht passiert,
  überträgt es zuerst, was wartet, bevor es eine Karte mit Netz erkennt. Ohne Netz geht die
  Nachricht gleich in die Warteschlange. Bleibt die Antwort des Servers auf eine aufgelegte Karte
  aus, bittet das Terminal, die Karte noch einmal aufzulegen: Die erste Nachricht kann der Server
  schon gezählt haben, die nächste ist neu.
- **Ausweis an seinen Eintrag gebunden**: Ein verschlüsselter Ausweis öffnet sich nur in dem
  Eintrag (Terminal, Nummer, Art, Zeit), für den er getippt wurde; aus der Ablage des Tablets lässt
  er sich nicht in einen neuen Eintrag übernehmen.
- **Antwort verloren**: Hat der Server eine Stempelung mit Netz gemacht, aber das Tablet die Antwort
  nicht bekommen, legt das Tablet sie in die Warteschlange; beim Übertragen erkennt der Server
  dieselbe Stempelung (dieselbe Person und Art vom Terminal binnen einer Minute oder, bis zu einer
  Stunde lang, mit derselben Tippzeit) und macht keine zweite. Kam der Aufruf mehr als eine Minute
  nach dem Tipp an, korrigiert der Server die Stempelung auf die Zeit des Tipps; die Korrektur steht
  wie jede mit Grund in den Änderungen des Tages.
- **Derselbe Eintrag zweimal** ergibt eine Stempelung; ein anderer Inhalt unter einer schon
  vergebenen Nummer wird abgelehnt.
- **Was der Inhaber sieht**: Unter **Einstellungen → Terminal** steht bei jedem Terminal jeder
  Eintrag, den der Server nicht angenommen hat, mit Grund (PIN, Karte oder QR-Code unbekannt,
  Ausweis nicht lesbar, Terminal bis Mitternacht gesperrt, Monat schon abgeschlossen), und jede Lücke in den Nummern. Ohne Netz kann
  das Tablet eine falsche PIN nicht erkennen; die Person sieht „gespeichert“, der Inhaber später die
  Ablehnung und trägt die Stempelung bei Bedarf mit Grund nach.
- **Nach einem [Austritt](anmeldung.md#austritt)** zählt, wann gestempelt wurde, nicht wann übertragen:
  Einträge bis zum Ende des letzten Tages gelten, spätere lehnt der Server als unbekannt ab.
- **Entkoppeln** wirkt auch hier: Ein widerrufenes Terminal überträgt nichts mehr, auch nicht, was noch wartet.

Fehlt dem Browser WebCrypto oder IndexedDB (etwa ohne HTTPS), stempelt das Terminal nur mit Netz
und zeigt ohne Netz „Keine Verbindung“.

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
