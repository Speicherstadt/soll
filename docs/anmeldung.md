---
title: "Anmeldung, Rollen und Module"
description: >-
  Wie Betriebe, Konten, Einladungen ohne E-Mail, Rollen, PIN und Module in Soll zusammenhängen und was der
  Server zum Start braucht.
---

# Anmeldung, Rollen und Module

## Betriebe

Eine Instanz von Soll trägt mehrere Betriebe. Ein Betrieb ist eine Organisation in Better Auth; wer
ihn anlegt, ist sein **Inhaber**. Jede Tabelle von Soll trägt die Kennung des Betriebs, und jeder
Aufruf der API gilt dem Betrieb, der in der Sitzung gewählt ist. Wer kein Mitglied eines Betriebs
ist, kann ihn nicht wählen und sieht keine seiner Daten.

## Rollen

| Rolle | Darf |
| --- | --- |
| Inhaber | alles ([Liste](#rechte-des-inhabers)) |
| Planer | lesen, einladen, stempeln, Zeiten aller korrigieren, Urlaub freigeben, Dienstplan planen ([Grenzen](#rechte-der-planer)) |
| Mitarbeiter | die eigenen Daten: stempeln, die eigenen Zeiten sehen und mit Grund korrigieren, Urlaub beantragen, sich krank melden, den veröffentlichten Dienstplan sehen |
| Lohnbüro | lesen, die Mitgliederliste, die Arbeitszeitmodelle mit ihren Löhnen, stempeln, Zeiten aller sehen, Krankheit sehen und die Bescheinigung markieren, den veröffentlichten Dienstplan sehen |
| Betriebsrat | lesen, die Mitgliederliste (§ 80 Abs. 2 BetrVG), stempeln, den veröffentlichten Dienstplan sehen |
| Extern | die eigenen Daten, ohne Pflicht zur Arbeitszeiterfassung; stempelt nicht, sieht aber die eigenen Zeiten aus der Zeit davor |
| Gerät | nur PINs am Terminal prüfen |

Jede Rolle außer dem Gerät legt [Zugänge zur API](api.md) an; ein Zugang darf genau, was die Rolle seiner Person gerade darf.

### Was Inhaber dürfen { #rechte-des-inhabers }

- **Betrieb:** einrichten, Module schalten, einladen, [Rollen ändern](#rolle-andern), den [Austritt](#austritt)
  eintragen.
- **Zugänge:** [Links zum Zurücksetzen eines Passworts](#passwort-andern-und-zurucksetzen) erzeugen, PINs setzen,
  Terminals koppeln, QR-Codes ausstellen und NFC-Karten eintragen.
- **Zeiten:** Arbeitszeitmodelle zuordnen, Zeiten aller mit Grund korrigieren, Urlaub freigeben, Krankheit sehen, die
  Frist der Bescheinigung einstellen.
- **Planen und dokumentieren:** den Dienstplan planen, die [Verfahrensdokumentation](verfahrensdokumentation.md)
  pflegen.

### Was Planer dürfen { #rechte-der-planer }

- **Lesen** und die Mitgliederliste sehen, Mitarbeiter und Externe einladen und zwischen diesen beiden Rollen wechseln.
- **Zeiten:** stempeln, Zeiten aller sehen und mit Grund korrigieren.
- **Urlaub:** freigeben und ablehnen, selbst freigegebenen Urlaub stornieren.
- **Dienstplan** planen.
- **Nur „abwesend“:** Abwesenheiten anderer außer offenen Anträgen sehen sie nicht näher.

### Für alle Rollen

Die Löhne in den Arbeitszeitmodellen sehen nur Inhaber und Lohnbüro, ebenso „krank“ bei anderen
([Abwesenheiten](abwesenheiten.md#wer-sieht-krank)). Die Rechte prüft der Server bei jedem Aufruf, auch bei den
Routen von Better Auth.

- **Mitgliederliste:** Namen, E-Mail-Adressen und Rollen sehen nur Inhaber, Planer, Lohnbüro und Betriebsrat.
  Mitarbeiter, Externe und Geräte sehen ihre eigene Rolle, aber keine anderen Mitglieder.
- **Mehrere Rollen:** Die Person darf, was jede davon darf; andere als diese sieben Rollen nimmt der Server nicht an.
- **Nachweis:** Jede Änderung einer Mitgliedschaft oder Rolle steht in der [Audit-Kette](audit-kette.md).

## Konto und Anmeldung

Wer einen Betrieb einrichtet, legt ein Konto mit E-Mail-Adresse und einem Passwort von mindestens
12 Zeichen an und wird Inhaber des Betriebs, den er in der [Einrichtung](einrichtung.md) anlegt.
Neue Konten ohne Einladung lassen sich mit `SOLL_REGISTRIERUNG=zu` abschalten
([Einstellungen](installation.md#einstellungen)); eingeladene Personen bekommen weiter eins.

Angemeldet wird mit E-Mail-Adresse oder Benutzernamen und Passwort oder mit einem [Passkey](#passkeys). Gehört ein
Konto zu einem Betrieb, wählt die App ihn bei der Anmeldung; ohne Betrieb führt sie in die Einrichtung.

- **Begrenzung:** Aufrufe unter `/api/auth/*` (Anmeldung, Registrierung) begrenzt der Server je Client-IP
  (`SOLL_TRUSTED_PROXIES`, siehe [Einstellungen](installation.md#einstellungen)).
- **Gesperrte Better-Auth-Routen:** die direkten zum Ändern von Benutzerdaten (`/update-user`, `/change-email`) und
  des Passworts (`/change-password`, `/verify-password`).
- **Ebenso gesperrt** sind die für Einladungen, Rollen, das Entfernen oder Verlassen eines Betriebs und das Verwalten
  von Passkeys. Dafür gibt es nur die Wege unten.

## Passwort ändern und zurücksetzen

**Ändern**: Unter **Einstellungen › Konto** setzt jede Person mit ihrem bisherigen Passwort ein neues.
Alle anderen Sitzungen enden, die eigene bleibt; offene Links zum Zurücksetzen gelten nicht mehr.
Zugänge zur API und Passkeys bleiben. Nach fünf Versuchen in einer Minute muss man warten;
Versuche beim Anlegen eines Passkeys zählen mit.

**Zurücksetzen** geht nur über einen einmaligen Link, mit dem ein neues Passwort gesetzt wird. Er ist nur
für die Person bestimmt: Wer ihn öffnet, bestimmt das Passwort. Erzeugen und Einlösen stehen in der
[Audit-Kette](audit-kette.md). Einen Link gibt es auf drei Wegen:

| Wer erzeugt den Link | Wie | Gültig |
| --- | --- | --- |
| ein Inhaber | **Einstellungen › Personen**, „Passwort zurücksetzen“; er sieht den Link einmal und gibt ihn weiter, auch an Personen ohne E-Mail-Adresse | 24 Stunden |
| die Person selbst | „Passwort vergessen?“ auf der Anmeldeseite, wenn der Server Mail versendet (`SOLL_SMTP_URL`) und das Konto eine E-Mail-Adresse hat | 1 Stunde |
| wer den Server betreibt | [`soll password-link <name>`](installation.md#ausgesperrter-inhaber), etwa für den einzigen Inhaber | 1 Stunde |

Jeder Link gilt einmal, gespeichert ist nur sein Hash (SHA-256). Ein neuer Link vom Inhaber oder
Betreiber macht alle älteren ungültig, ein Link per Mail nur ältere aus Mails: Sonst könnte jeder, der
die Adresse kennt, einen übergebenen Link beenden. Bis der Link benutzt wird, gilt das alte Passwort.

Nach dem Zurücksetzen enden **alle** Sitzungen, Passkeys und [Zugänge zur API](api.md) der Person. Wer
zurücksetzt, hat das Passwort vergessen oder fürchtet, dass jemand anderes im Konto ist; dann soll
nichts von vorher das Konto noch öffnen.

PIN, QR-Code, Karte und Kalender-Abo bleiben, sie öffnen das Konto nicht. Die Seite meldet nicht selbst an, damit ein
Inhaber, der den Link auf seinem Gerät öffnet, nicht unbemerkt als die andere Person weiterarbeitet.

Auch was beim Ändern oder Zurücksetzen gerade läuft, überlebt es nicht: Eine Anmeldung mit dem alten
Passwort oder einem gelöschten Passkey lehnt der Server ab, ebenso einen Passkey oder Zugang zur API,
den eine beendete Sitzung noch anlegen will.

Links zum Zurücksetzen, die im Konto eines Inhabers für andere erzeugt wurden, enden mit, sobald dieses
Konto zurückgesetzt wird. Einladungen, die ein Eindringling dort oder im Konto eines Planers erzeugt
hat, gelten dagegen weiter, bis sie nach sieben Tagen ablaufen.

### Was ein Inhaber nicht kann

- **Konten, die auch zu einem anderen Betrieb gehören**, setzt er nicht zurück: Das Passwort öffnet auch
  den anderen Betrieb.
    - Das gilt auch, wenn die Person dort ausgeschieden ist: Nimmt jener Betrieb den Austritt zurück, öffnet das
      Konto ihn wieder.
    - Der Server prüft das beim Erzeugen und noch einmal beim Einlösen. Es bleiben der Weg per Mail und der Betreiber
      des Servers.
- **Das eigene Konto** setzt er nicht zurück, sonst käme jemand an einer offenen Sitzung ohne das
  bisherige Passwort zu einem neuen. Dafür gibt es das Ändern.
- Ein Zugang zur API kann keinen Link erzeugen und kein Passwort ändern.

Für einen **anderen Inhaber** darf er einen Link erzeugen: Beide haben dieselben Rechte und können
einander schon die Rolle nehmen, und für einen zweiten Inhaber ohne E-Mail-Adresse ist es der einzige Weg in
der App.

Unbemerkt bleibt es nicht: Das alte Passwort gilt dann nicht mehr, und der Vorgang steht in der Audit-Kette mit dem
Namen dessen, der den Link erzeugt hat.

Der Link eines Inhabers gilt nicht mehr, sobald die Person den Betrieb verlassen hat oder wer ihn erzeugt hat, kein Inhaber mehr ist.

### Was nach außen sichtbar ist

„Passwort vergessen“ antwortet immer gleich und bevor der Server nach dem Konto sucht; weder Text noch
Dauer verraten, ob es eins gibt. An Adressen ohne Postfach (`.invalid`, Personen ohne E-Mail) geht nie
Mail. Je Client-IP sind 20 Aufrufe in der Minute möglich, je Postfach drei Mails in der Stunde; darüber
bleibt die Antwort gleich, nur die Mail bleibt aus.

In der [Audit-Kette](audit-kette.md) steht jeder Link von Inhaber oder Betreiber, wenn er erzeugt und
wenn er eingelöst wird, und jedes neue Passwort, in jedem Betrieb des Kontos; nie der Link, sein Hash
oder ein Passwort. Im Log steht der Link nicht.

Eine Anfrage per Mail steht erst darin, wenn der Link benutzt wurde, sonst könnten Fremde die Kette füllen. Akteur
beim Einlösen ist `anmeldung`, nicht die Person: Bewiesen ist nur, dass jemand den Link hatte.

## Passkeys

Mit einem Passkey meldet sich eine Person ohne Benutzername und Passwort an: mit Fingerabdruck, Gesicht
oder PIN ihres Handys, Rechners oder Sicherheitsschlüssels. Passkeys sind freiwillig, das Passwort gilt immer weiter.
Am [Terminal](terminal.md) gibt es keine.

Die Prüfung macht nur ihr Gerät; Soll bekommt davon nichts und speichert nur den öffentlichen Schlüssel, den Namen des
Passkeys, den Tag und die Bauart des Geräts.

- **Anlegen**: unter **Einstellungen › Konto** mit einem Namen und dem eigenen Passwort. Auf der
  Anmeldeseite steht dann „Mit Passkey anmelden“.
- **Umbenennen und entfernen**: an derselben Stelle, nur die eigenen; auch ein Inhaber sieht und entfernt
  keine fremden. Wo die Person schon angemeldet ist, bleibt sie es.
- **Gerät verloren?** Dann ändert sie auch ihr Passwort, das beendet alle anderen Sitzungen.
- **Passwort vergessen**: Ein neuer Passkey geht ohne Passwort nicht, und das
  [Zurücksetzen](#passwort-andern-und-zurucksetzen) entfernt alle Passkeys der Person.
- **Nach dem Austritt**: Ein Passkey öffnet dann so wenig wie das Passwort, mit demselben Hinweis; gehört
  das Konto noch zu einem anderen Betrieb, meldet er dort weiter an. Er bleibt gespeichert und gilt
  wieder, wenn der Inhaber den [Austritt](#austritt) zurücknimmt.

Zum Anlegen verlangt der Server das Passwort, eine offene Sitzung reicht nicht: Sonst könnte jemand an
einem unbeaufsichtigten Gerät still einen bleibenden Zugang schaffen. Für das Passwort gelten dieselben
fünf Versuche in der Minute wie beim Ändern. Danach bleiben fünf Minuten, und nur dieselbe Sitzung kann
abschließen.

Das Gerät muss die Person jedes Mal prüfen; ein Sicherheitsschlüssel ohne PIN genügt nicht, weil der Passkey allein
das Konto öffnet. Entfernen geht ohne Passwort, denn es öffnet nichts.

Anlegen und Entfernen stehen in der [Audit-Kette](audit-kette.md) jedes Betriebs des Kontos, ohne den
Namen des Passkeys. Umbenennen steht nicht darin.

Passkeys brauchen einen aktuellen Browser und eine Adresse mit HTTPS und einem Namen, nicht einer
IP-Adresse; fehlt etwas davon, bietet Soll sie nicht an. Sie gelten nur unter dem Namen aus `SOLL_URL`:
Ändert er sich, meldet sich jede Person mit dem Passwort an und legt neue an.

## Einladung ohne E-Mail

1. Der Inhaber (oder für Mitarbeiter und Externe ein Planer) legt unter **Einstellungen › Personen** eine Einladung
   mit Name und Rolle an, in der Einrichtung auch für eine ganze Liste auf einmal.
2. Er bekommt einen Link, den er weitergibt.
3. Wer ihn öffnet, wählt einen Benutzernamen und ein Passwort (mindestens 12 Zeichen) und meldet sich danach damit an;
   eine E-Mail-Adresse braucht es nicht.

Ein Link gilt sieben Tage und nur einmal. Gespeichert wird nur der Hash des Links, nicht der Link selbst.
[Passkeys](#passkeys) lassen sich danach zum Konto hinzufügen.

Unter **Einstellungen › Personen** steht auch, wer zum Betrieb gehört, mit Name und Rolle; der Inhaber sieht unter
„Bearbeiten“ auch den Benutzernamen, falls ihn jemand vergessen hat.

### Offene Einladungen { #offene-einladungen }

Unter **Einstellungen › Personen** stehen die Einladungen, die noch niemand angenommen hat: Name,
Rolle, bis wann sie gelten und von wem sie sind. Den Link zeigt die Liste nicht noch einmal, der
Server kennt nur seinen Hash.

- **Widerrufen** löscht die Einladung; ihr Link gilt sofort nicht mehr. Ein Planer widerruft nur Einladungen, die er
  auch aussprechen dürfte.
- **Gleichzeitig angenommen:** Dann gilt genau eins von beiden, der Server prüft und schreibt in einer Transaktion.
- **Abgelaufen:** Die Einladung steht nicht mehr in der Liste, und Soll
  [löscht sie von selbst](loeschkonzept.md#abgelaufene-zugangsmittel).

Eine Einladung gilt nur, solange die Person, die sie ausgesprochen hat, noch im Betrieb ist und diese
Rolle noch vergeben darf. Sonst könnte jemand sich vor dem Austritt einen Weg zurück offenhalten.

## Rolle ändern { #rolle-andern }

Unter **Einstellungen › Personen**, „Bearbeiten“, gibt der Inhaber einer Person eine andere Rolle. Ein
Planer darf dabei nur, was er beim Einladen darf: aus einem Mitarbeiter einen Externen machen und
umgekehrt. Inhaber, Planer und alle anderen kann er nicht ändern, auch sich selbst nicht. Die Rolle
„Gerät“ lässt sich nicht vergeben.

Die neue Rolle gilt sofort, auch in offenen Sitzungen und für Zugänge zur API: Der Server liest sie bei
jedem Aufruf neu. Ein Betrieb behält immer mindestens einen Inhaber, für den kein Austritt eingetragen
ist; das prüft der Server in derselben Transaktion, in der er schreibt, auch bei zwei Anfragen zugleich.

## Austritt { #austritt }

Verlässt eine Person den Betrieb, trägt der Inhaber unter **Einstellungen › Personen**, „Bearbeiten“,
ihren **letzten Tag im Betrieb** ein. Der Tag darf in der Zukunft liegen, heute sein oder vergangen.

| Bis zum Ende dieses Tages | Danach |
| --- | --- |
| alles wie bisher: anmelden, stempeln, Kalender | in diesem Betrieb nichts mehr ([was gesperrt ist](#nach-dem-letzten-tag)) |

Der Server vergleicht den Tag bei jeder Anfrage mit dem Datum in Berlin, und zwar erst, wenn sie
vollständig angekommen ist; es braucht keinen Zeitgeber, damit der Zugang endet. Soll er **sofort**
enden, trägt der Inhaber gestern ein. Endet die letzte Schicht erst nach Mitternacht, ist der letzte
Tag der, an dem sie endet, sonst fehlt das „Gehen“.

**Nach dem letzten Tag gesperrt**{ #nach-dem-letzten-tag } sind in diesem Betrieb:

- die Anmeldung, weder mit Passwort noch mit Passkey, und jede offene Sitzung;
- das Terminal (PIN, QR-Code, Karte), der [Zugang zur API](api.md) und der Kalender-Feed;
- Push-Nachrichten, Erinnerungen und offene Links für ein neues Passwort.

**Was bleibt**: Stempelungen, Abwesenheiten, Stundenzettel, Monatsabschlüsse und die Audit-Kette. Der
Austritt löscht nichts; wie lange was bleibt, steht im [Löschkonzept](loeschkonzept.md).

- **Letzter Monat:** In der Übersicht und im [DATEV-Export](datev.md) steht die Person weiter, auch wenn sie nur Urlaub
  hatte oder krank war; der Betrieb schließt ihn ab wie bei allen anderen.
- **Zeiten und Soll:** Ihre Zeiten kann er weiter mit Grund korrigieren. Nach dem letzten Tag läuft kein Soll mehr auf
  ([Regeln](regeln.md), R-33).
- **Schichten** nach diesem Tag bleiben im Dienstplan, bis der Betrieb sie neu verteilt.
- **Mails**, die der Betrieb selbst auslöst, bekommt die Person noch: den Stundenzettel beim Abschluss und die
  Entscheidung über einen offenen Antrag.

**Noch nicht gesendete Stempelungen**: Was ein Handy ohne Netz gespeichert hat und erst nach dem
letzten Tag senden will, nimmt der Server nicht mehr an, denn die Person ist dort nicht mehr angemeldet.
Gelöscht wird es nicht, es bleibt auf dem Gerät. Der Betrieb trägt fehlende Zeiten unter **Zeiten** mit
Grund nach.

Ein [Terminal](terminal.md) ohne Netz sendet dagegen als Gerät des Betriebs: Was dort bis zum Ende des letzten Tages
gestempelt wurde, zählt auch später noch; was danach kam, lehnt der Server ab, und das Terminal zeigt es dem Betrieb.

**Falsches Datum**: Der Inhaber ändert den Tag oder nimmt den Austritt zurück, auch nachdem er vorbei
ist (Liste „Ausgeschieden“). Danach gelten Konto, Passwort, Passkeys, PIN, Karte und Zugänge zur API
wie zuvor; offene Sitzungen sind beendet, die Person meldet sich neu an. Eintragen, Ändern und
Zurücknehmen stehen mit Person und Zeit in der [Audit-Kette](audit-kette.md).

**Wiedereintritt**: Kommt jemand später wieder, lädt der Inhaber neu ein; es entsteht ein neues Konto mit
neuem Benutzernamen. Zurücknehmen ist nur für den Irrtum gedacht: Es täte so, als wäre die Person nie weg
gewesen, und für die Zwischenzeit liefe Soll auf.

**Nicht möglich**: Der letzte Inhaber kann nicht ausscheiden; er gibt die Rolle zuerst jemand anderem.
Gehört ein Konto auch zu einem anderen Betrieb, bleibt dort alles, wie es war.

## PIN

Für das Terminal setzt der Inhaber jeder Person eine PIN aus 6 bis 8 Ziffern; gespeichert wird sie
als Hash (Argon2id). PINs gehören zum Modul Terminal: Ist es aus, lehnt der Server Setzen und Prüfen ab; gesetzte
PINs bleiben und gelten wieder, sobald es an ist.

Nach **fünf falschen Versuchen in Folge** ist sie gesperrt, bis der Inhaber eine neue setzt; eine richtige PIN
dazwischen setzt den Zähler zurück. Jeder Fehlversuch steht in der Audit-Kette. Wer den Betrieb verlassen hat, wird am
Terminal mit seiner PIN nicht mehr erkannt ([Austritt](#austritt)).

Am [Terminal](terminal.md) erkennt die PIN die Person allein. Deshalb gibt es jede PIN im Betrieb
nur einmal, und Soll speichert daneben eine Kennung (HMAC-SHA-256 mit einem Schlüssel aus
`SOLL_SECRET_KEY`), über die es die Person findet; eine gesperrte PIN gilt dort nicht.

Falsche Versuche am Terminal sperren das Terminal, nicht die Person. Eine ältere PIN mit 4 oder 5 Ziffern wird weiter
geprüft, neu setzen lässt sich nur eine mit 6 bis 8.

## Module

| Modul | Wofür | Standard |
| --- | --- | --- |
| Arbeitszeit | Stempeln, Prüfung, Monatsabschluss, Abwesenheiten | an |
| Dienstplan | Schichten planen und veröffentlichen | aus |
| Projektzeit | Kunden, Aufträge, Stoppuhr | aus |
| Terminal | Tablet am Eingang | aus |

Der Inhaber schaltet die Module, zuerst über die vier Fragen der [Einrichtung](einrichtung.md),
später unter Einstellungen. Die Navigation zeigt nur die Bereiche der eingeschalteten Module. Ein ausgeschaltetes
Modul lehnt der Server ab, nicht nur die Oberfläche; seine Daten bleiben erhalten und sind beim Einschalten wieder da.

Arbeitszeit lässt sich nicht abschalten, solange der Betrieb Beschäftigte hat, denn dann gilt die Pflicht zur
Erfassung (BAG, 13.09.2022, 1 ABR 22/21). Kommt eine beschäftigte Person hinzu, durch Einladung oder Rollenwechsel,
schaltet Soll die Arbeitszeit wieder ein und sagt dem Inhaber warum; mehr dazu unter
[Betrieb ohne Beschäftigte](einrichtung.md#betrieb-ohne-beschaftigte).

Abgelehnt wird jede Adresse unter `/api/v1/<modul>/` (`arbeitszeit`, `dienstplan`, `projektzeit`,
`terminal`) mit `403` und `{"fehler": "modul_aus", "modul": "…"}`. Ein Test liest alle Routen aus
dem Server selbst und prüft jede, auch eine später hinzugekommene. Für jeden Betrieb offen bleiben
nur der Betrieb mit seinen Modulen, die Einrichtung, Standorte, Einladungen, die Auskunft nach
Art. 15 DSGVO und die [Prüfseite](monatsabschluss.md).

## Start des Servers

Der Server braucht `SOLL_SECRET_KEY`: 32 zufällige Bytes in Base64, etwa aus
`openssl rand -base64 32`. Ohne gültigen Schlüssel startet er nicht. Mit dem Schlüssel signiert
Better Auth seine Sitzungen, später verschlüsselt Soll damit geheime Spalten. `SOLL_URL` ist die
Adresse, unter der die Instanz erreichbar ist; sie steht in den Links zum Einladen und zum Zurücksetzen eines Passworts.
