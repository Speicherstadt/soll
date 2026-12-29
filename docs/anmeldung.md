---
title: "Anmeldung, Rollen und Module"
description: >-
  Wie Betriebe, Konten, Einladungen ohne E-Mail, Rollen, PIN und Module in Soll zusammenhängen und was der
  Server zum Start braucht.
---

# Anmeldung, Rollen und Module

Hier liest du, wer was darf, wie man Leute einlädt, was bei vergessenem Passwort hilft und was beim Austritt passiert.

Direkt zu: [Einladen](#einladung-ohne-e-mail) · [Rollen](#rollen) · [Passwort](#passwort-andern-und-zurucksetzen) ·
[Passkeys](#passkeys) · [Austritt](#austritt) · [PIN](#pin) · [Module](#module)

## Leute einladen { #einladung-ohne-e-mail }

1. Der Inhaber öffnet **Einstellungen › Personen** (Planer nur für Mitarbeiter und Externe).
2. Er legt eine Einladung mit Name und Rolle an.
3. Er gibt den Link weiter.
4. Die Person öffnet ihn und wählt Benutzernamen und Passwort (mindestens 12 Zeichen). Eine E-Mail-Adresse braucht es
   nicht.

Ein Link gilt **sieben Tage und nur einmal**; Soll speichert nur seinen Hash.

Unter **Einstellungen › Personen** steht, wer dazugehört. Vergessene Benutzernamen sieht der Inhaber unter
**Bearbeiten**.

### Offene Einladungen

Unter **Einstellungen › Personen** stehen noch nicht angenommene Einladungen, mit Name, Rolle, Ablauf und Absender.
Den Link zeigt die Liste nicht noch einmal. Ist er verloren, hilft nur widerrufen und neu einladen.

- **Widerrufen** macht den Link sofort ungültig. Planer widerrufen nur, was sie selbst aussprechen dürften.
- **Gleichzeitig angenommen:** Es gilt genau eins von beiden.
- **Abgelaufene** verschwinden und werden [gelöscht](loeschkonzept.md#abgelaufene-zugangsmittel).
- **Absender muss bleiben:** Die Einladung gilt nur, solange die Person, die sie ausgesprochen hat, noch im Betrieb ist
  und die Rolle vergeben darf.

## Rollen

| Rolle | Darf |
| --- | --- |
| Inhaber | alles ([Liste](#rechte-des-inhabers)) |
| Planer | einladen, Zeiten aller korrigieren, Urlaub freigeben, planen ([Grenzen](#rechte-der-planer)) |
| Mitarbeiter | eigene Zeiten stempeln und mit Grund korrigieren, Urlaub, Krankmeldung, veröffentlichten Plan sehen |
| Lohnbüro | Mitglieder, Arbeitszeitmodelle mit Löhnen, stempeln, Zeiten aller, Krankheit, Bescheinigung markieren, Plan sehen |
| Betriebsrat | Mitglieder (§ 80 Abs. 2 BetrVG), stempeln, veröffentlichten Plan sehen |
| Extern | eigene Daten; stempelt nicht (sieht alte eigene Zeiten), keine Erfassungspflicht |
| Gerät | nur PINs am Terminal prüfen |

Außer dem Gerät kann jede Rolle [API-Zugänge](api.md) anlegen; sie dürfen, was die Rolle gerade darf.

### Inhaber { #rechte-des-inhabers }

- **Betrieb:** einrichten, Module schalten, einladen, [Rollen ändern](#rolle-andern), [Austritt](#austritt) eintragen.
- **Zugänge:** [Passwort-Links](#passwort-andern-und-zurucksetzen), PINs, Terminals, QR-Codes, NFC-Karten.
- **Zeiten:** Modelle zuordnen, Zeiten aller mit Grund korrigieren, Urlaub freigeben, Krankheit sehen, Frist der
  Bescheinigung einstellen.
- **Planen und dokumentieren:** Dienstplan und [Verfahrensdokumentation](verfahrensdokumentation.md).

### Planer { #rechte-der-planer }

- Mitgliederliste sehen, Mitarbeiter und Externe einladen und zwischen beiden wechseln.
- Stempeln, Zeiten aller sehen und mit Grund korrigieren.
- Urlaub freigeben, ablehnen, selbst freigegebenen stornieren. Dienstplan planen.
- Fremde Abwesenheiten sehen sie (außer offenen Anträgen) nur als „abwesend“.

### Gilt für alle

- **Löhne** sehen nur Inhaber und Lohnbüro, ebenso „krank“ anderer ([Wer sieht krank](abwesenheiten.md#wer-sieht-krank)).
- **Mitgliederliste** (Namen, E-Mails, Rollen) nur für Inhaber, Planer, Lohnbüro, Betriebsrat. Andere sehen nur ihre
  eigene Rolle.
- **Mehrere Rollen:** alles, was jede darf.
- **Prüfung:** Der Server prüft die Rechte bei jedem Aufruf. Jede Änderung steht in der [Audit-Kette](audit-kette.md).

## Rolle ändern

1. Der Inhaber öffnet **Einstellungen › Personen** und **Bearbeiten**.
2. Er wählt die neue Rolle. Sie gilt sofort, auch in offenen Sitzungen und API-Zugängen.

Planer dürfen nur Mitarbeiter und Externe tauschen. „Gerät“ lässt sich nicht vergeben. Ein Betrieb behält immer
mindestens einen Inhaber ohne Austritt.

## Anmelden und Konto { #konto-und-anmeldung }

Du meldest dich mit E-Mail-Adresse oder Benutzername und Passwort an, oder mit einem [Passkey](#passkeys). Bei nur einem
Betrieb wählt die App ihn selbst.

- **Ein Betrieb** gehört dir, wenn du ihn anlegst (Inhaber). Eine Instanz trägt mehrere Betriebe; wer kein Mitglied ist,
  sieht nichts davon.
- **Neue Konten ohne Einladung** kann der Betreiber mit `SOLL_REGISTRIERUNG=zu` abschalten
  ([Einstellungen](installation.md#einstellungen)). Eingeladene bekommen weiter eins.
- **Begrenzung:** Anmeldung und Registrierung sind je Internet-Adresse begrenzt
  (`SOLL_TRUSTED_PROXIES`, [Einstellungen](installation.md#einstellungen)).

## Passwort ändern und zurücksetzen

### Passwort ändern

Unter **Einstellungen › Konto** mit dem bisherigen Passwort ein neues setzen. Alle anderen Sitzungen enden, offene
Zurücksetz-Links gelten nicht mehr. API-Zugänge und Passkeys bleiben. Nach fünf Versuchen in einer Minute musst du
warten.

### Passwort vergessen

| Wer | Wie | Link gilt |
| --- | --- | --- |
| du selbst | „Passwort vergessen?“ (Server versendet Mail, `SOLL_SMTP_URL`, und du hast eine Adresse) | 1 Stunde |
| Inhaber | **Einstellungen › Personen › Passwort zurücksetzen**, gibt ihn weiter | 24 Stunden |
| Betreiber des Servers | [`soll password-link <name>`](installation.md#ausgesperrter-inhaber), etwa für den einzigen Inhaber | 1 Stunde |

!!! warning "Der Link ist nur für die Person selbst"

    Wer ihn öffnet, bestimmt das Passwort.

Danach enden **alle** Sitzungen, Passkeys und API-Zugänge. PIN, QR-Code, Karte und Kalender-Abo bleiben. Die Seite meldet
dich nicht selbst an.

!!! warning "Fremde Einladungen widerrufen"

    Hat ein Eindringling im Konto eines Inhabers oder Planers Einladungen erzeugt, gelten sie weiter, sieben Tage lang.
    Wer wieder im Konto ist, widerruft sie unter [Offene Einladungen](#offene-einladungen).

??? note "Was mit den Links sonst gilt"

    - Jeder Link gilt einmal (nur sein Hash wird gespeichert). Ein neuer Link von Inhaber oder Betreiber macht alle älteren
      ungültig, ein Mail-Link nur ältere Mail-Links. Bis zur Nutzung gilt das alte Passwort.
    - Gerade laufende Anmeldungen mit altem Passwort oder gelöschtem Passkey werden abgelehnt.
    - Wird das Konto eines Inhabers zurückgesetzt, enden auch die Links, die darin für andere erzeugt wurden.
    - Link eines Inhabers endet, wenn die Person den Betrieb verlässt oder der Erzeuger kein Inhaber mehr ist.

### Was ein Inhaber nicht kann

- **Konten, die auch zu einem anderen Betrieb gehören** (auch nach dem Ausscheiden dort), setzt er nicht zurück. Es
  bleiben der Mail-Weg und der Betreiber.
- **Das eigene Konto** setzt er nicht zurück, dafür gibt es das Ändern.
- Ein API-Zugang erzeugt keinen Link und ändert kein Passwort.

Für einen **anderen Inhaber** darf er einen Link erzeugen. Das bleibt nicht unbemerkt: Das alte Passwort gilt dann
nicht mehr, und der Vorgang steht mit seinem Namen in der Audit-Kette.

??? note "Was nach außen sichtbar ist"

    - „Passwort vergessen“ antwortet immer gleich, niemand erfährt, ob es ein Konto gibt. An Adressen ohne Postfach
      (`.invalid`) geht nie Mail. Je Internet-Adresse 20 Aufrufe pro Minute, je Postfach drei Mails pro Stunde.
    - In der [Audit-Kette](audit-kette.md) jedes Betriebs steht jeder Link von Inhaber oder Betreiber (erzeugt und
      eingelöst) und jedes neue Passwort, nie Link, Hash oder Passwort. Der Link steht auch nicht im Log.
    - Eine Mail-Anfrage steht erst darin, wenn der Link benutzt wurde. Akteur beim Einlösen ist „anmeldung“.

## Passkeys

Mit einem Passkey meldest du dich ohne Passwort an, mit Fingerabdruck, Gesicht oder PIN deines Geräts. Er ist
freiwillig, das Passwort gilt immer weiter. Am [Terminal](terminal.md) gibt es keine.

1. Öffne **Einstellungen › Konto**.
2. Tippe **Passkey anlegen**, gib einen Namen und dein Passwort ein und bestätige auf deinem Gerät.
3. Auf der Anmeldeseite steht dann „Mit Passkey anmelden“.

- **Umbenennen und entfernen:** nur eigene, auch der Inhaber entfernt keine fremden. Angemeldete bleiben angemeldet.
- **Gerät verloren?** Ändere auch dein Passwort, das beendet alle anderen Sitzungen.
- **Passwort vergessen:** Das [Zurücksetzen](#passwort-andern-und-zurucksetzen) entfernt alle Passkeys.
- **Nach dem Austritt** öffnet er diesen Betrieb nicht (andere Betriebe weiterhin); er gilt wieder, wenn der Austritt
  zurückgenommen wird.
- **Voraussetzung:** aktueller Browser, HTTPS und ein Name statt IP-Adresse. Ändert sich die Adresse (`SOLL_URL`),
  meldest du dich mit Passwort an und legst neue an.

??? note "Sicherheit von Passkeys"

    - Soll speichert nur den öffentlichen Schlüssel, Name, Tag und Gerätebauart; die Prüfung macht dein Gerät.
    - Zum Anlegen braucht es das Passwort, eine offene Sitzung reicht nicht. Fürs Passwort gelten dieselben fünf Versuche
      je Minute wie beim Ändern.
    - Stimmt es, hast du fünf Minuten zum Abschließen, in derselben Sitzung. Entfernen geht ohne Passwort, denn es öffnet
      nichts.
    - Das Gerät prüft dich jedes Mal; ein Sicherheitsschlüssel ohne PIN genügt nicht.
    - Anlegen und Entfernen stehen in der Audit-Kette (ohne Name), Umbenennen nicht.

## Austritt

Verlässt jemand den Betrieb:

1. Der Inhaber öffnet **Einstellungen › Personen › Bearbeiten**.
2. Er trägt den **letzten Tag im Betrieb** ein (Zukunft, heute oder Vergangenheit). Für ein sofortiges Ende ist das
   gestern.
3. Endet die letzte Schicht erst nach Mitternacht, gehört der Tag hin, an dem sie endet, sonst fehlt das „Gehen“.

Bis zum Ende des Tages läuft alles normal. **Danach gesperrt**{ #nach-dem-letzten-tag } sind für diesen Betrieb:

- Anmeldung (Passwort und Passkey) und offene Sitzungen,
- Terminal (PIN, QR, Karte), API-Zugang und Kalender-Feed,
- Push, Erinnerungen und offene Passwort-Links.

**Nichts wird gelöscht:** Stempelungen, Abwesenheiten, Stundenzettel, Abschlüsse und Audit-Kette bleiben
([Löschkonzept](loeschkonzept.md)).

- **Letzter Monat:** Die Person bleibt in Übersicht und [DATEV-Export](datev.md), auch nur mit Urlaub oder Krankheit.
  Der Inhaber schließt ihn ab wie bei allen.
- **Zeiten** lassen sich weiter mit Grund korrigieren. Nach dem letzten Tag entstehen keine Sollstunden mehr (R-33).
- **Schichten** danach bleiben im Plan, bis wer plant sie neu verteilt.
- **Mails**, die der Betrieb auslöst (Stundenzettel, Antragsentscheidung), bekommt sie noch.
- **Ohne Netz:** Handy-Stempelungen, die erst danach senden, nimmt der Server nicht an (sie bleiben auf dem Gerät); der
  Inhaber trägt sie unter **Zeiten** nach. Ein Terminal ohne Netz liefert dagegen, was bis zum letzten Tag gestempelt wurde. Späteres lehnt der Server ab, und das
  Terminal zeigt es.
- **Falsches Datum:** ändern oder zurücknehmen (Liste „Ausgeschieden“), dann gilt alles wie zuvor, die Person meldet sich
  neu an. Alles steht in der Audit-Kette.
- **Wiedereintritt:** neu einladen, neuer Benutzername. Zurücknehmen ist nur für Irrtümer, sonst entstünden für die
  Lücke Sollstunden.
- **Letzter Inhaber:** kann nicht ausscheiden, erst die Rolle weitergeben. Andere Betriebe bleiben unberührt.

## PIN

Für das [Terminal](terminal.md) setzt der Inhaber je Person eine PIN aus 6 bis 8 Ziffern (nur mit Modul Terminal; bei
ausgeschaltetem Modul bleiben gesetzte PINs gespeichert).

- **Sperre:** Nach fünf falschen Versuchen in Folge gesperrt, bis der Inhaber eine neue setzt. Eine richtige dazwischen
  setzt den Zähler zurück. Eine gesperrte PIN gilt auch am Terminal nicht.
- **Am Terminal:** Falsche PINs am Terminal zählen gegen das Terminal, nicht gegen die Person
  ([Sperre](terminal.md#sperre)).
- **Nur einmal** im Betrieb, denn am Terminal erkennt sie die Person allein.
- **Gespeichert** als Hash (Argon2id), plus eine Kennung zum Finden (HMAC-SHA-256 mit `SOLL_SECRET_KEY`).
- **Alte PINs** mit 4 oder 5 Ziffern werden weiter geprüft, neu gehen nur 6 bis 8.
- **Fehlversuche** stehen in der Audit-Kette. Nach dem [Austritt](#austritt) gilt die PIN nicht mehr.

## Module

| Modul | Wofür | Standard |
| --- | --- | --- |
| Arbeitszeit | Stempeln, Prüfung, Monatsabschluss, Abwesenheiten | an |
| Dienstplan | Schichten planen | aus |
| Projektzeit | Kunden, Aufträge, Stoppuhr | aus |
| Terminal | Tablet am Eingang | aus |

Der Inhaber schaltet sie zuerst in der [Einrichtung](einrichtung.md), später unter Einstellungen. Ein ausgeschaltetes
Modul ist auch im Server gesperrt; die Daten bleiben und sind beim Einschalten wieder da.

- **Arbeitszeit** bleibt an, solange Beschäftigte da sind (BAG, 13.09.2022, 1 ABR 22/21). Kommt eine Person hinzu
  (angenommene Einladung oder Rollenwechsel), schaltet Soll sie ein und erklärt warum
  ([ohne Beschäftigte](einrichtung.md#betrieb-ohne-beschaftigte)).
- **Immer offen:** Betrieb, Einrichtung, Standorte, Einladungen, Auskunft nach Art. 15 DSGVO und
  [Prüfseite](monatsabschluss.md).

## Start des Servers

Der Server braucht `SOLL_SECRET_KEY` (32 zufällige Bytes in Base64, etwa `openssl rand -base64 32`), sonst startet er
nicht. `SOLL_URL` ist die Adresse deiner Instanz; sie steht in den Einladungs- und Passwort-Links. Mehr unter
[Installation](installation.md#einstellungen).
