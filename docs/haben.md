---
title: "Projektzeit an Haben übergeben"
description: >-
  Abgerechnete Projektzeit aus Soll an die Buchhaltung Haben übergeben: Token anlegen, Kunden verbinden,
  übergeben und Fehler beheben.
---

# Übergabe an Haben

Unter **Projekte → Haben** übergeben Inhaber und Planer abgerechnete Projektzeit an die
Buchhaltung in [Haben](https://haben.app/). Sie steht dort unter **Zeiteinträge** und wird in Haben
zur Rechnung. Soll spricht dafür die dokumentierte REST-API von Haben an (`docs/api.md` in Haben);
eine andere Verbindung zwischen den Programmen gibt es nicht.

Die Übergabe gehört zum Modul [Projektzeit](projektzeit.md). Du findest sie unter **Projekte → Haben**.

## Einrichten und übergeben

1. **Zugang.** In Haben unter **Einstellungen → KI-Assistenten und API** ein Token mit den Rechten „Kontakte lesen“
   (`kontakte:lesen`) und „Leistungen anlegen“ (`leistungen:schreiben`) anlegen.
    - In Soll trägt der Inhaber die Adresse von Haben (etwa `https://haben.example.de`, mit oder ohne `/api/v1`) und
      das Token ein.
    - Soll speichert das Token mit `SOLL_SECRET_KEY` verschlüsselt und zeigt es nie wieder.
    - Für eine andere Adresse trägt man das Token neu ein, damit es nie an einen fremden Server geht.
    - Soll ruft nur öffentliche Adressen über `https` ab.
    - Liegt Haben im eigenen Netz oder läuft es über `http`, gibt der Betreiber die Adresse mit
      `SOLL_IMPORT_ALLOWED_ORIGINS` frei ([Installation](installation.md)).
2. **Kunden lesen.** Soll liest die Kontakte aus Haben (ohne archivierte). Jeden verbindet man mit einem Kunden in
   Soll oder übernimmt ihn als neuen Kunden mit Name und Kundennummer. Ein Kontakt gehört zu höchstens einem Kunden.

    Nur die Buchungen verbundener Kunden gehen an Haben.
3. **Übergeben.** Auftrag und Tage wählen: Soll zeigt die beendeten Buchungen mit ihrem Stand und
   übergibt auf Knopfdruck alle, die noch fehlen, höchstens 100 auf einmal (Haben nimmt 120 Aufrufe
   in der Minute je Token an).

| Stand | Bedeutung |
| --- | --- |
| offen | noch nicht abgerechnet, änderbar |
| wartet auf Haben | abgerechnet und gesperrt, Haben hat den Eintrag noch nicht bestätigt; der Grund steht daneben |
| in Haben | Haben hat den Eintrag angelegt oder wiedererkannt |
| abgerechnet ohne Haben | von Hand abgerechnet, bevor es Haben gab; geht nicht noch einmal in eine Rechnung |

## Was übergeben wird

Je Buchung eine Leistung (`POST /api/v1/leistungen`):

| Feld bei Haben | aus Soll |
| --- | --- |
| `contactId` | der Kontakt, mit dem der Kunde des Auftrags verbunden ist |
| `workedOn` | der Arbeitstag der Buchung |
| `minutes` | die ganzen Minuten der Buchung |
| `description` | Tätigkeit und Notiz, dazu „Stundennachweis Nr. …“, wenn die Buchung in einem unterschriebenen Nachweis steht; kein Name der Person |
| `hourlyRateCents` | der Satz, mit dem die Buchung abgerechnet wurde; ohne Satz („nicht hinterlegt“) fehlt das Feld, und Haben nimmt den Satz des Kunden |
| `nonBillable` | `true` für eine Tätigkeit, die der Betrieb nicht abrechnet: Haben führt sie, rechnet sie aber nie ab |
| `project` | Auftragsnummer und Name |
| `source`, `externalId` | `soll` und die Kennung der Buchung |

## Wiederholen: nichts doppelt

Die Übergabe rechnet die Buchungen zuerst ab, in derselben Transaktion wie eine
Notiz je Buchung für Haben, und sperrt sie damit. Dann geht jede, die Haben noch nicht bestätigt hat, an Haben.

Weil die Kennung der Buchung `externalId` ist, legt Haben bei einer Wiederholung nichts neu an, sondern antwortet mit
dem vorhandenen Eintrag: nach einer verlorenen Antwort, einem zweiten Klick oder einem neuen Versuch nach einem
Fehler. Was Haben schon bestätigt hat, schickt Soll nicht noch einmal.

Eine Wiederholung schickt die Leistung so, wie sie abgerechnet wurde: Wird danach eine Tätigkeit abrechenbar oder ein
Auftrag umbenannt, ändert das nichts mehr; nur den Kontakt nimmt Soll vom Kunden, wie er jetzt verbunden ist, und den
Stundennachweis, wenn er inzwischen unterschrieben ist.

Eine Buchung über 24 Stunden (eine vergessene Stoppuhr) nimmt Haben nicht an; Soll lehnt sie vor dem Abrechnen ab
(`422 zu_lang`), man korrigiert sie zuerst.

## Fehler beheben

Antwortet Haben nicht, lehnt es das Token ab (abgelaufen, widerrufen, ohne Recht), kommen zu viele Aufrufe
oder meldet Haben einen eigenen Fehler, hört Soll mit dem Senden auf; die übrigen Buchungen bleiben „wartet auf Haben“
und gehen mit der nächsten Übergabe.

Lehnt Haben eine einzelne Leistung ab (etwa weil der Kontakt kein Kunde oder archiviert ist), steht seine Meldung an
der Buchung, und Soll macht mit den anderen weiter. Ist der Fehler behoben, etwa der Kunde mit dem richtigen Kontakt
verbunden, übergibt man noch einmal.

Verliert die Person, die übergibt, währenddessen ihre Rolle oder ihre Anmeldung, oder schaltet der Inhaber das Modul
Projektzeit aus, vermerkt Soll noch, was Haben schon angenommen hat, und sendet nichts weiter.

## Korrekturen und Stundennachweis

Eine übergebene Buchung ist abgerechnet und bleibt gesperrt (`409 abgerechnet`).
Eine Korrektur ist eine neue Buchung oder eine Änderung in Haben, solange der Eintrag dort auf keiner
Rechnung steht. Ein abgeschlossener Monat ändert sich dabei nie: Die Übergabe liest nur Projektzeit,
die der Monatsabschluss nicht sperrt.

Die API von Haben nimmt zu Leistungen und Rechnungen keine Anlagen an (Belege
sind dort Eingangsrechnungen). Deshalb nennt jede Leistung ihren Nachweis, und das PDF lädt man unter
**Projekte → Nachweise** herunter und hängt es in Haben an die Rechnung.
