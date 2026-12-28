---
title: "Monatsabschluss und Prüfwert"
description: >-
  Monat bestätigen, abschließen und sperren: was auf dem Stundenzettel steht und wie die Prüfseite eine
  spätere Änderung zeigt.
---

# Monatsabschluss und Prüfwert

Am Monatsende bestätigst du deine Zeiten, dann schließt der Inhaber den Monat ab. Danach ist er gesperrt, und du
bekommst deinen **Stundenzettel** mit einem **Prüfwert**. An ihm fällt jede spätere Änderung auf, auch eine an der
Datenbank vorbei.

Direkt zu: [Abschließen](#ablauf) · [Alle auf einmal](#alle-personen-auf-einmal) · [Sperre](#danach-ist-der-monat-gesperrt) ·
[Korrektur](#korrektur-als-gegeneintrag) · [Stundenzettel](#stundenzettel) · [Prüfseite](#prufwert-und-prufseite) ·
[Aufbewahrung](#aufbewahrung-und-aussonderung)

![Monatsabschluss eines Monats mit Bestätigung, Abschluss, Soll, Ist, Saldo und den Tagen](assets/screenshots/monat-light-desktop.png#only-light)
![Monatsabschluss eines Monats mit Bestätigung, Abschluss, Soll, Ist, Saldo und den Tagen](assets/screenshots/monat-dark-desktop.png#only-dark)

## Monat abschließen { #ablauf }

Unter **Zeiten → Monatsabschluss** steht der Vormonat: Soll, Ist, Saldo und darunter jeden Tag mit Arbeit, Feiertag,
Abwesenheit, geplanter Schicht, Befund oder Änderung.

1. **Du:** Tippe **Monat bestätigen**. Ändert sich danach etwas, gilt die Bestätigung nicht mehr, und du bestätigst neu.
2. **Inhaber:** Er tippt **Monat abschließen**. Hat die Person nicht bestätigt (etwa ausgeschieden), braucht es einen
   Grund, der auf dem Stundenzettel steht.

- **Erst wenn er vorbei ist** und keine Schicht offen ist. Ein vergessenes Gehen trägst du zuerst nach. Soll stempelt
  nie selbst aus. Ein Gehen ohne Kommen hält nicht auf, steht aber als Befund (R-01) da.
- **9 Stunden warten:** nach der letzten Stempelung, weil die Schicht noch weiterlaufen kann. Die Seite nennt Datum und
  Uhrzeit („Abschließen geht ab …“).
- **Zu spät angekommen:** Stempelungen ohne Netz aus dieser Zeit, die erst nach dem Abschluss ankommen, lehnt Soll ab.
  Man trägt sie als Gegeneintrag ein.
- **Tabelle:** Feiertag (Soll 0, mit Namen), Gutschrift markiert, „Geändert“ bei Änderungen von Hand. Ein Klick auf den
  Tag zeigt wer was warum. Soll und Saldo folgen [R-33](regeln.md#r-33-soll-ist-und-uberstundenkonto); übrige Tage stehen
  nur in der Summe, Gegeneinträge darunter.

??? note "Standort oder Beschäftigungsbeginn später geändert?"

    Beide gehören nicht zum abgeschlossenen Inhalt. Passen die Tage dann nicht mehr zu den Summen, zeigen Tabelle,
    Stundenzettel und **Zeiten** die Minuten vom Abschluss, ohne Feiertag und Gutschrift. „Nicht hinterlegt“ bleibt.

## Alle Personen auf einmal

1. Inhaber und Planer öffnen **Zeiten → Monatsabschluss → Alle Personen**.
2. Der Inhaber wählt mehrere Monate aus und schließt sie zusammen ab. Jeder wird einzeln geprüft, bekommt seinen
   Prüfwert und Stundenzettel.

- **Je Person:** bestätigt, abgeschlossen, offene Schichten, Verstöße und Hinweise, Saldo. Ein Klick öffnet den Monat.
- **Wer steht da:** alle bis Monatsende im Betrieb, die stempeln, und wer gestempelt, Urlaub oder Krankheit hatte (auch
  [ausgeschieden](anmeldung.md#austritt)).
- **Nur Unauffälliges wählbar:** gültig bestätigt, ohne offene Schicht und Befund, mit Soll. Der Rest einzeln. Nichts ist
  vorausgewählt: Ein Abschluss lässt sich **nicht zurücknehmen**.
- **Abgelehnt?** Die anderen bleiben abgeschlossen, die Seite nennt Person und Grund. Auch ein neuer Befund führt zur
  Ablehnung. **Anhalten** stoppt nach dem laufenden Monat. Auch wer die Seite verlässt, lässt die übrigen
  Monate offen.
- **Ohne Bestätigung** nur einzeln. Kein gemeinsamer Grund, keine Rangfolge (nach Namen sortiert, § 87 Abs. 1 Nr. 6 BetrVG), kein Krankheitshinweis
  für Unbefugte. Das Lohnbüro bekommt die Liste nicht.

## Danach ist der Monat gesperrt

Niemand kann mehr stempeln, nachtragen, ändern oder entfernen, was den Monat der Person verändern würde. Das gilt auch
für:

- **Arbeitszeitmodell** und [Abwesenheiten](abwesenheiten.md#abgeschlossener-monat).
- **Sollquelle:** an jedem Tag in oder vor dem letzten abgeschlossenen Monat.
- **Veröffentlichte Schichten:** in einem Monat, der mit [Soll aus dem Plan](dienstplan.md#soll-aus-dem-plan)
  abgeschlossen wurde.

??? note "Welche Änderungen rund um den Monatswechsel gesperrt sind"

    - Verschieben einer Stempelung aus einem offenen Monat hinein.
        - Ausgenommen ist das Gehen am Ersten des Monats, das zur
          Nachtschicht des noch offenen letzten Tags davor gehört: Es zählt zu diesem Tag und bleibt änderbar.
    - Am Ersten des Folgemonats jede Änderung, die eine Nachtschicht des letzten Tags ändern würde. Ein Kommen, das mehr
      als 9 Stunden nach dem Gehen eine neue Schicht beginnt, bleibt erlaubt.
    - Am letzten Tag des Vormonats, auch wenn er offen ist, alles, was eine Stempelung in eine Schicht dieses Tags zöge
      oder aus ihr löste (etwa eine Abendschicht weniger als 9 Stunden davor, oder das Kommen einer Nachtschicht
      entfernen, deren Gehen im Monat liegt).
    - Weiter zurück alles, was eine Kette von Schichten mit weniger als 9 Stunden Abstand anders schnitte (eine Schicht
      reicht höchstens 24 Stunden über ihren Beginn hinaus, ab Beginn der Kette).

    Was die Stempelungen je Arbeitstag nicht ändert, bleibt erlaubt. Soll liest dafür sechs Monate und zwei Tage davor
    bis zwei Tage danach.

### Fehler nach dem Abschluss: Gegeneintrag { #korrektur-als-gegeneintrag }

1. Inhaber oder Planer tragen einen **Gegeneintrag** ein: Tag, Minuten (mit Minus zieht er ab) und Grund.
2. Er zählt im laufenden Monat. Der alte Monat und sein Prüfwert bleiben.

Er steht auf dem Stundenzettel des laufenden Monats und auf der Prüfseite des alten als Korrektur.

## Stundenzettel

Ein PDF (A4, Deutsch), jederzeit unter **Stundenzettel (PDF)**. Vor dem Abschluss ist er ein Entwurf ohne Prüfwert.

Darauf: Tage mit Abwesenheiten, Soll, Ist, Saldo je Tag, Befunde mit Norm, Gegeneinträge, Startsalden im Stichtagsmonat
([Salden zum Stichtag](konten.md#salden-zum-stichtag)), wer bestätigt und abgeschlossen hat, und der Prüfwert.

- **Per Mail:** beim Abschluss, wenn [Mail eingerichtet](installation.md#einstellungen) ist und die Person eine Adresse
  hat. Dem Inhaber sagt die App, ob sie rausging.
- **Neu berechnet:** Ein später geladener Zettel kann anders aussehen; der gespeicherte Inhalt und der Prüfwert bleiben.
- **Nicht hinterlegt:** Soll und Ist, wenn an einem Tag der Beschäftigung weder ein Arbeitszeitmodell noch Soll aus dem
  Plan gilt oder der Betrieb weder Standort noch Bundesland hat. Abschließen
  geht trotzdem, denn Zeiten aufzuzeichnen ist Pflicht (§ 16 Abs. 2 ArbZG, § 17 MiLoG).

## Prüfwert und Prüfseite

Ein Prüfwert sieht so aus: `Nr. 1234 · 3f98…`. Jede Person hat für jeden Monat einen eigenen.

1. Öffne die **Prüfseite** (`/pruefen`, Link auf dem Stundenzettel). Keine Anmeldung nötig, also auch für Ausgeschiedene
   oder eine Prüferin von Zoll oder Arbeitsschutz.
2. Gib den Prüfwert ein.

![Die Prüfseite am Handy: ein Prüfwert stimmt mit dem Stand des Betriebs überein](assets/screenshots/pruefen-light-phone.png#only-light)
![Die Prüfseite am Handy: ein Prüfwert stimmt mit dem Stand des Betriebs überein](assets/screenshots/pruefen-dark-phone.png#only-dark)

- **Übereinstimmend:** Der Monat ist wie beim Abschluss.
- **Abweichung:** mit Grund (geänderte Tage, die [Audit-Kette](audit-kette.md) bis zum Prüfwert, oder der Abschluss
  selbst).
- **Echt, Inhalt nach Ablauf der Frist entfernt:** Monat, Abschluss, Aussonderung und Frist, ohne Namen.
    - Nur wenn die Aussonderung selbst in der Kette steht, nicht in der Zukunft datiert ist, zum Abschluss passt und nicht
      vor Ablauf der Frist kam. Sonst ist es eine Abweichung.

Monat, Name und geänderte Tage erscheinen nur bei einem Prüfwert, dessen Kettenglied noch stimmt.

## Aufbewahrung und Aussonderung

Soll bewahrt jeden abgeschlossenen Monat so lange auf, wie das Gesetz verlangt, und **entfernt ihn dann**
(Art. 5 Abs. 1 lit. e, Art. 17 DSGVO):

| Monat | Frist | Warum |
| --- | --- | --- |
| mit Stundenlohn, Minijob, Zuschlag oder ohne Arbeitszeitmodell (an einem Tag, auch durch Gegeneintrag) | 8 Jahre | Buchungsbeleg (§ 147 Abs. 1 Nr. 4, Abs. 3 Satz 1 AO, § 257 Abs. 4 HGB) |
| sonst (fester Monatslohn) | 2 Jahre | Arbeitszeit (§ 16 Abs. 2 ArbZG, § 17 Abs. 1 MiLoG) |

Die Frist beginnt am Ende des Jahres, in dem abgeschlossen wurde: Oktober 2026, im November abgeschlossen, ohne
Lohnbezug, wird am 1. Januar 2029 entfernt. Nie abgeschlossene Monate bleiben.

!!! warning "Vor einer Außenprüfung sichern"

    Soll weiß nicht, ob für ein Jahr noch eine Steuerfestsetzung offen ist, dann läuft die Frist nicht ab (§ 147 Abs. 3
    AO). Wer eine Prüfung hat, legt vorher eine [Sicherung](installation.md#sicherung) an.

??? note "Was genau entfernt wird"

    - Stempelungen (alle Fassungen), Gegeneinträge, Bestätigungen und der Abschluss.
    - Abwesenheiten, die ganz in entfernten Monaten liegen (auch abgelehnte und zurückgezogene).
    - Der gespeicherte Inhalt in der [Audit-Kette](audit-kette.md). Die Einträge bleiben (nur Hash), Kette und Prüfwerte
      stimmen weiter; die Entfernung steht selbst darin.
    - Der Monat bleibt gesperrt, einen Stundenzettel gibt es nicht mehr.
    - Würde das einen noch aufbewahrten Monat ändern (Nachtschicht über Silvester), wartet der Monat.
    - Der Server prüft beim Start und alle sechs Stunden.

## Verfahrensdokumentation

Für die [Verfahrensdokumentation](verfahrensdokumentation.md) nach GoBD (BMF-Schreiben vom 28.11.2019, Rz. 107 ff. und
151 ff.) beschreibt Soll, wie der Abschluss Unveränderbarkeit herstellt.

??? note "Wortlaut: Prüfwert, Inhalt, Prüfung und Korrektur"

    Der Text folgt dem Baustein `pruefwert` aus `packages/gobd-kern/src/verfahrensdoku/kern.ts` in
    [Speicherstadt/bausteine](https://github.com/Speicherstadt/bausteine/tree/main/packages/gobd-kern), erweitert um den
    Bezug auf den Monat.

    **Prüfwert.** Der Prüfwert ist Nummer und Hash des Eintrags im Protokoll, mit dem der Monat einer Person
    abgeschlossen wurde. Außerhalb des Servers aufbewahrt, auf dem Stundenzettel der Person, zeigt er später, ob das
    Protokoll bis zu diesem Eintrag nachträglich verändert wurde.

    **Inhalt des Abschlusses.** Der Eintrag schreibt eine Zeile mit dem Inhalt des Monats als kanonischem JSON
    (Stempelungen je Arbeitstag, Minuten des Arbeitszeitmodells und bei Soll aus dem Plan `planMinuten` je Tag, Soll und
    Ist, Befunde mit Norm, Gegeneinträge) und dessen SHA-256.

    Der Hash der Zeile steht im Eintrag, der Hash des Eintrags im Prüfwert; damit deckt der Prüfwert genau diesen Monat
    dieser Person.

    **Prüfung.** Die Prüfseite rechnet die Kette bis zum Eintrag nach, vergleicht die Zeile des Abschlusses mit dem Hash
    im Eintrag und die Aufzeichnungen des Monats, wie sie die Datenbank heute hält, mit denen im Abschluss.

    Eine Änderung an der Datenbank vorbei verhindert das nicht; es macht sie sichtbar (Rz. 60). Gegen den, der den
    Server betreibt, schützt der Prüfwert in der Hand der Beschäftigten, den er nicht mehr ändern kann.

    **Sperre und Korrektur.** Nach dem Abschluss lehnt der Server jede Schreiboperation ab, die den Monat ändern würde;
    eine Korrektur ist ein Gegeneintrag mit Grund in einer eigenen Tabelle, der ebenfalls im Protokoll steht (Rz. 58 f.:
    Änderungen bleiben nachvollziehbar, der ursprüngliche Inhalt bleibt erhalten).
