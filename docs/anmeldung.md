---
title: Anmeldung, Rollen und Module
description: >-
  Wie Betriebe, Konten, Einladungen per Link ohne E-Mail, Rollen, PIN und Module in Soll
  zusammenhängen, und welche Einstellung der Server zum Start braucht.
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
| Inhaber | alles: den Betrieb einrichten, Module schalten, einladen, Rollen ändern, [Links zum Zurücksetzen eines Passworts](#passwort-andern-und-zurucksetzen) erzeugen, PINs setzen, Terminals koppeln, QR-Codes ausstellen und NFC-Karten eintragen, Arbeitszeitmodelle zuordnen, Zeiten aller mit Grund korrigieren, Urlaub freigeben, Krankheit sehen, die Frist der Bescheinigung einstellen, den Dienstplan planen, die [Verfahrensdokumentation](verfahrensdokumentation.md) pflegen |
| Planer | lesen, die Mitgliederliste, Mitarbeiter und Externe einladen, stempeln, Zeiten aller sehen und mit Grund korrigieren, Urlaub freigeben und ablehnen, selbst freigegebenen Urlaub stornieren, den Dienstplan planen; Abwesenheiten anderer außer offenen Anträgen nur als „abwesend“ |
| Mitarbeiter | die eigenen Daten: stempeln, die eigenen Zeiten sehen und mit Grund korrigieren, Urlaub beantragen, sich krank melden, den veröffentlichten Dienstplan sehen |
| Lohnbüro | lesen, die Mitgliederliste, die Arbeitszeitmodelle mit ihren Löhnen, stempeln, Zeiten aller sehen, Krankheit sehen und die Bescheinigung markieren, den veröffentlichten Dienstplan sehen |
| Betriebsrat | lesen, die Mitgliederliste (§ 80 Abs. 2 BetrVG), stempeln, den veröffentlichten Dienstplan sehen |
| Extern | die eigenen Daten, ohne Pflicht zur Arbeitszeiterfassung; stempelt nicht, sieht aber die eigenen Zeiten aus der Zeit davor |
| Gerät | nur PINs am Terminal prüfen |

Jede Rolle außer dem Gerät legt [Zugänge zur API](api.md) an; ein Zugang darf genau, was die Rolle seiner Person gerade darf.

Die Löhne in den Arbeitszeitmodellen sehen nur Inhaber und Lohnbüro, ebenso „krank“ bei anderen ([Abwesenheiten](abwesenheiten.md#wer-sieht-krank)). Die Rechte prüft der Server bei jedem Aufruf, auch bei den Routen von Better Auth: Die Mitgliederliste mit Namen, E-Mail-Adressen und Rollen sehen nur Inhaber, Planer, Lohnbüro und Betriebsrat; Mitarbeiter, Externe und Geräte sehen ihre eigene Rolle, aber keine anderen Mitglieder. Hat eine Person mehrere Rollen, darf sie, was jede
davon darf; andere als diese sieben Rollen nimmt der Server nicht an. Jede Änderung einer Mitgliedschaft oder Rolle steht in
der [Audit-Kette](audit-kette.md).

## Konto und Anmeldung

Wer einen Betrieb einrichtet, legt ein Konto mit E-Mail-Adresse und einem Passwort von mindestens
12 Zeichen an und wird Inhaber des Betriebs, den er in der [Einrichtung](einrichtung.md) anlegt.
Neue Konten ohne Einladung lassen sich mit `SOLL_REGISTRIERUNG=zu` abschalten
([Einstellungen](installation.md#einstellungen)); eingeladene Personen bekommen weiter eins.
Angemeldet wird mit E-Mail-Adresse oder Benutzernamen. Gehört ein Konto zu einem Betrieb, wählt
die App ihn bei der Anmeldung; ohne Betrieb führt sie in die Einrichtung. Aufrufe unter `/api/auth/*`
(Anmeldung, Registrierung) begrenzt der Server je Client-IP (`SOLL_TRUSTED_PROXIES`, siehe
[Einstellungen](installation.md#einstellungen)); die direkten Better-Auth-Routen zum Ändern von
Benutzerdaten (`/update-user`, `/change-email`) und des Passworts (`/change-password`,
`/verify-password`) sind gesperrt.

## Passwort ändern und zurücksetzen

**Ändern**: Unter **Einstellungen › Konto** setzt jede Person mit ihrem bisherigen Passwort ein neues.
Alle anderen Sitzungen enden, die eigene bleibt; offene Links zum Zurücksetzen gelten nicht mehr.
Zugänge zur API und Passkeys bleiben. Nach fünf Versuchen in einer Minute muss man warten.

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
nichts von vorher das Konto noch öffnen. PIN, QR-Code, Karte und Kalender-Abo bleiben, sie öffnen das
Konto nicht. Die Seite meldet nicht selbst an, damit ein Inhaber, der den Link auf seinem Gerät öffnet,
nicht unbemerkt als die andere Person weiterarbeitet.

Auch was beim Ändern oder Zurücksetzen gerade läuft, überlebt es nicht: Eine Anmeldung mit dem alten
Passwort oder einem gelöschten Passkey lehnt der Server ab, ebenso einen Passkey oder Zugang zur API,
den eine beendete Sitzung noch anlegen will.

Links zum Zurücksetzen, die im Konto eines Inhabers für andere erzeugt wurden, enden mit, sobald dieses
Konto zurückgesetzt wird. Einladungen, die ein Eindringling dort oder im Konto eines Planers erzeugt
hat, gelten dagegen weiter, bis sie nach sieben Tagen ablaufen.

### Was ein Inhaber nicht kann

- **Konten, die auch zu einem anderen Betrieb gehören**, setzt er nicht zurück: Das Passwort öffnet auch
  den anderen Betrieb. Der Server prüft das beim Erzeugen und noch einmal beim Einlösen. Es bleiben der
  Weg per Mail und der Betreiber des Servers.
- **Das eigene Konto** setzt er nicht zurück, sonst käme jemand an einer offenen Sitzung ohne das
  bisherige Passwort zu einem neuen. Dafür gibt es das Ändern.
- Ein Zugang zur API kann keinen Link erzeugen und kein Passwort ändern.

Für einen **anderen Inhaber** darf er einen Link erzeugen: Beide haben dieselben Rechte und können
einander schon entfernen, und für einen zweiten Inhaber ohne E-Mail-Adresse ist es der einzige Weg in
der App. Unbemerkt bleibt es nicht: Das alte Passwort gilt dann nicht mehr, und der Vorgang steht in der
Audit-Kette mit dem Namen dessen, der den Link erzeugt hat.

Der Link eines Inhabers gilt nicht mehr, sobald die Person den Betrieb verlässt (auch wenn sie später
wiederkommt) oder wer ihn erzeugt hat, kein Inhaber mehr ist.

### Was nach außen sichtbar ist

„Passwort vergessen“ antwortet immer gleich und bevor der Server nach dem Konto sucht; weder Text noch
Dauer verraten, ob es eins gibt. An Adressen ohne Postfach (`.invalid`, Personen ohne E-Mail) geht nie
Mail. Je Client-IP sind 20 Aufrufe in der Minute möglich, je Postfach drei Mails in der Stunde; darüber
bleibt die Antwort gleich, nur die Mail bleibt aus.

In der [Audit-Kette](audit-kette.md) steht jeder Link von Inhaber oder Betreiber, wenn er erzeugt und
wenn er eingelöst wird, und jedes neue Passwort, in jedem Betrieb des Kontos; nie der Link, sein Hash
oder ein Passwort. Eine Anfrage per Mail steht erst darin, wenn der Link benutzt wurde, sonst könnten
Fremde die Kette füllen. Akteur beim Einlösen ist `anmeldung`, nicht die Person: Bewiesen ist nur, dass
jemand den Link hatte. Im Log steht der Link nicht.

## Einladung ohne E-Mail

Der Inhaber (oder für Mitarbeiter und Externe ein Planer) legt eine Einladung mit Name und Rolle an,
unter **Einstellungen › Personen**, in der Einrichtung auch für eine ganze Liste auf einmal, und
bekommt einen Link, den er weitergibt. Wer ihn öffnet, wählt einen
Benutzernamen und ein Passwort (mindestens 12 Zeichen) und meldet sich danach damit an; eine
E-Mail-Adresse braucht es nicht. Ein Link gilt sieben Tage und nur einmal. Gespeichert wird nur der
Hash des Links, nicht der Link selbst. Passkeys lassen sich danach zum Konto hinzufügen. Unter
**Einstellungen › Personen** steht auch, wer zum Betrieb gehört, mit Name und Rolle.

## PIN

Für das Terminal setzt der Inhaber jeder Person eine PIN aus 6 bis 8 Ziffern; gespeichert wird sie
als Hash (Argon2id). Nach **fünf falschen Versuchen in Folge** ist sie gesperrt, bis der Inhaber eine
neue setzt; eine richtige PIN dazwischen setzt den Zähler zurück. Jeder Fehlversuch steht in der
Audit-Kette. Wer den Betrieb verlassen hat, wird am Terminal mit seiner PIN nicht mehr erkannt.
PINs gehören zum Modul Terminal: Ist es aus, lehnt der Server Setzen und Prüfen ab; gesetzte PINs
bleiben und gelten wieder, sobald es an ist.

Am [Terminal](terminal.md) erkennt die PIN die Person allein. Deshalb gibt es jede PIN im Betrieb
nur einmal, und Soll speichert daneben eine Kennung (HMAC-SHA-256 mit einem Schlüssel aus
`SOLL_SECRET_KEY`), über die es die Person findet; eine gesperrte PIN gilt dort nicht. Falsche
Versuche am Terminal sperren das Terminal, nicht die Person. Eine PIN mit 4 oder 5 Ziffern von vor
S-801 wird weiter geprüft, neu setzen lässt sich nur eine mit 6 bis 8.

## Module

| Modul | Wofür | Standard |
| --- | --- | --- |
| Arbeitszeit | Stempeln, Prüfung, Monatsabschluss, Abwesenheiten | an |
| Dienstplan | Schichten planen und veröffentlichen | aus |
| Projektzeit | Kunden, Aufträge, Stoppuhr | aus |
| Terminal | Tablet am Eingang | aus |

Der Inhaber schaltet die Module, zuerst über die vier Fragen der [Einrichtung](einrichtung.md),
später unter Einstellungen. Die Navigation zeigt nur die Bereiche der eingeschalteten Module. Ein ausgeschaltetes Modul lehnt der Server ab, nicht nur die
Oberfläche; seine Daten bleiben erhalten und sind beim Einschalten wieder da. Arbeitszeit lässt sich
nicht abschalten, solange der Betrieb Beschäftigte hat, denn dann gilt die Pflicht zur Erfassung
(BAG, 13.09.2022, 1 ABR 22/21). Kommt eine beschäftigte Person hinzu, durch Einladung oder
Rollenwechsel, schaltet Soll die Arbeitszeit wieder ein und sagt dem Inhaber warum; mehr dazu unter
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
