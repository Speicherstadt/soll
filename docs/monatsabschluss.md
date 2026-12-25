---
title: Monatsabschluss und Prüfwert
description: >-
  Wie die Person ihren Monat bestätigt, der Betrieb ihn abschließt und sperrt, was auf dem
  Stundenzettel steht und wie die Prüfseite eine spätere Änderung zeigt.
---

# Monatsabschluss und Prüfwert

Am Ende jedes Monats bestätigt jede Person ihre Zeiten, danach schließt der Betrieb den Monat ab.
Ab dann ist der Monat gesperrt, und die Person bekommt ihren **Stundenzettel** mit einem
**Prüfwert**. An ihm fällt jede spätere Änderung auf, auch eine, die der Betreiber des Servers an
der Datenbank vorbei macht.

![Monatsabschluss eines Monats mit Bestätigung, Abschluss, Soll, Ist, Saldo und den Tagen](assets/screenshots/monat-light-desktop.png#only-light)
![Monatsabschluss eines Monats mit Bestätigung, Abschluss, Soll, Ist, Saldo und den Tagen](assets/screenshots/monat-dark-desktop.png#only-dark)

![Die Prüfseite am Handy: ein Prüfwert stimmt mit dem Stand des Betriebs überein](assets/screenshots/pruefen-light-phone.png#only-light)
![Die Prüfseite am Handy: ein Prüfwert stimmt mit dem Stand des Betriebs überein](assets/screenshots/pruefen-dark-phone.png#only-dark)

## Ablauf

Unter **Zeiten → Monatsabschluss** steht der Vormonat: oben Soll, Ist und Saldo, darunter die Tage mit
Arbeit, Feiertag, Abwesenheit, geplanter Schicht, Befund oder Änderung, mit Beginn, Ende, Pause, Dauer,
Soll, Saldo und Befund mit Norm. Soll und Saldo eines Tages folgen
[R-33](regeln.md#r-33-soll-ist-und-uberstundenkonto): Ein Feiertag hat beim Arbeitszeitmodell Soll 0 und
steht mit seinem Namen da, die Gutschrift eines Urlaubs- oder Kranktags zählt in der Dauer mit und ist
als Gutschrift markiert. Das Soll der übrigen Tage steht nur in der Summe; Gegeneinträge stehen unter der Tabelle. Tage mit
einer Änderung von Hand tragen die Marke „Geändert“; wer was wann und warum geändert hat, steht am Tag
unter **Zeiten**, den ein Klick auf den Tag öffnet.

Der Standort und der Beginn der Beschäftigung gehören nicht zum abgeschlossenen Inhalt. Ändern sie sich
nach dem Abschluss so, dass die Tage nicht mehr zu den Summen passen, zeigen Tabelle, Stundenzettel
und der Tag unter **Zeiten** die Minuten, die der Abschluss festgehalten hat, ohne Feiertag und
Gutschrift. Tage, die beim Abschluss „nicht hinterlegt“ waren, bleiben es.

1. **Die Person bestätigt** ihren Monat mit **Monat bestätigen**. Ändert sich danach noch etwas an
   ihren Aufzeichnungen, gilt die Bestätigung nicht mehr („Bestätigung gilt nicht mehr: seitdem
   geändert“), und sie bestätigt den neuen Stand.
2. **Der Inhaber schließt ab** mit **Monat abschließen**. Hat die Person den Stand nicht bestätigt,
   etwa weil sie ausgeschieden ist, geht das nur mit einem Grund; er steht auf dem Stundenzettel.

Abgeschlossen wird nur ein Monat, der vorbei ist, und nur, wenn keine Schicht mehr offen ist: Fehlt
ein Gehen, wird es zuerst nachgetragen. Soll stempelt nie selbst aus. Ein Gehen ohne Kommen öffnet
keine Schicht und hält den Abschluss nicht auf; es steht als Befund (R-01) auf dem Stundenzettel.

Abgeschlossen wird außerdem erst **9 Stunden nach der letzten Stempelung** des Monats. So lange kann
die letzte Schicht noch weiterlaufen: Ein Kommen am Ersten, keine 9 Stunden nach einem Gehen spät am
letzten Tag, gehört noch zu dieser Schicht. Wäre der Monat schon gesperrt, lehnte Soll dieses Kommen
ab, und die Arbeitszeit bliebe unaufgezeichnet. Bis dahin steht unter dem Stand „Abschließen geht ab
…“ mit Datum und Uhrzeit. Eine Stempelung ohne Netz aus diesen 9 Stunden, die erst nach dem Abschluss
ankommt, lehnt der Server ab; sie wird als Gegeneintrag erfasst.

## Alle Personen auf einmal

Inhaber und Planer öffnen unter **Zeiten → Monatsabschluss** mit **Alle Personen** die Liste des Monats:
je Person, ob sie bestätigt hat, ob abgeschlossen ist, offene Schichten, die Zahl der Verstöße und
Hinweise und der Saldo. Ein Klick auf den Namen öffnet den Monat der Person. In der Liste stehen alle, die
bis zum Ende des Monats im Betrieb waren und stempeln, und wer im Monat gestempelt hat, Urlaub hatte oder
krank war, auch wenn die Person inzwischen [ausgeschieden](anmeldung.md#austritt) ist. Ein Inhaber, der
den ganzen Monat [nicht stempelt](stempeln.md#stempelt-nicht), steht nur darin, wenn er trotzdem
gestempelt hat, Urlaub hatte oder krank war.

Der Inhaber wählt mehrere Monate aus und schließt sie zusammen ab. Das tut je Person dasselbe wie
**Monat abschließen**: Jeder Monat wird für sich geprüft, bekommt seinen eigenen Prüfwert, und der
Stundenzettel geht per Mail raus. Wird einer abgelehnt, bleiben die anderen abgeschlossen, und die Seite
nennt die Person und den Grund. **Anhalten** beendet den Lauf nach dem Monat, der gerade abgeschlossen wird;
auch wer die Seite verlässt, lässt die übrigen Monate offen.

- **Auswählen lässt sich nur, was unauffällig ist**: von der Person gültig bestätigt, ohne offene Schicht,
  ohne Befund und mit hinterlegtem Soll. Alle anderen Monate öffnet der Inhaber einzeln. Bekommt ein Monat
  einen Befund, nachdem die Liste geladen wurde, lehnt der Server ihn im Sammelabschluss ab.
- **Nichts ist vorausgewählt**, auch kein unauffälliger Monat: Ein Abschluss lässt sich nicht zurücknehmen.
- **Einen gemeinsamen Grund gibt es nicht.** Ohne Bestätigung wird ein Monat nur einzeln abgeschlossen.
- **Das Lohnbüro bekommt die Liste nicht**, obwohl es den Monat jeder Person einzeln lesen darf: Es braucht
  sie nicht, um Lohn abzurechnen, und eine Gegenüberstellung aller Personen soll so wenige wie möglich
  erreichen.
- Die Liste ist nach Namen sortiert und lässt sich nicht nach Saldo oder Befunden ordnen; sie zeigt keine
  Zahl, die nicht im Monat der Person steht (§ 87 Abs. 1 Nr. 6 BetrVG). Wer Krankheit nicht sehen darf,
  sieht auch keinen Hinweis, der sie verriete.

## Danach ist der Monat gesperrt

Der Server lehnt jede Schreiboperation ab, die den abgeschlossenen Monat der Person ändern würde:

- Stempeln, Nachtragen, Ändern und Entfernen einer Stempelung mit einem Zeitpunkt im Monat, auch das
  Verschieben einer Stempelung aus einem offenen Monat hinein. Ausgenommen ist das Gehen am Ersten,
  das zur Nachtschicht des noch offenen letzten Tags davor gehört: Es zählt zu diesem Tag, nicht zum
  abgeschlossenen Monat, und bleibt änderbar,
- am Ersten des Folgemonats jede Änderung, die eine Nachtschicht des letzten Tags ändern würde: Eine
  Schicht gehört zu dem Tag, an dem sie beginnt. Ein Kommen am Ersten, das mehr als 9 Stunden nach
  dem Gehen eine neue Schicht beginnt, bleibt erlaubt,
- am letzten Tag des Vormonats, auch wenn er noch offen ist, jede Änderung, die eine Stempelung des
  abgeschlossenen Monats in eine Schicht dieses Tags zöge oder aus ihr löste: etwa eine Schicht am
  Abend, der sich die erste Schicht des Monats weniger als 9 Stunden später anschlösse, oder das
  Entfernen des Kommens einer Nachtschicht, deren Gehen im Monat liegt,
- früher im Vormonat jede Änderung, die über eine Kette von Schichten mit weniger als 9 Stunden
  Abstand die Schichten des Monats anders schnitte (eine Schicht reicht höchstens 24 Stunden über
  ihren Beginn hinaus, gezählt ab dem Beginn der Kette),
- eine Zuordnung eines Arbeitszeitmodells, die das Soll eines Tags im Monat ändern würde,
- eine Änderung der Sollquelle ([Soll aus dem Plan](dienstplan.md#soll-aus-dem-plan)) für einen Tag
  in oder vor dem letzten abgeschlossenen Monat (`409 monat_gesperrt`), sowie in einem mit Soll aus
  dem Plan abgeschlossenen Monat das Ändern oder Entfernen veröffentlichter Schichten und das
  Veröffentlichen von Entwürfen (`409 monat_abgeschlossen`),
- eine [Abwesenheit](abwesenheiten.md#abgeschlossener-monat), die einen Tag im Monat ändern würde:
  ein Antrag, eine Freigabe, ein Storno, eine Bescheinigung für Krankheit im Urlaub oder ein neues
  Ende einer Krankheit.

Erlaubt bleibt jede Änderung, die an den Stempelungen des Monats je Arbeitstag nichts ändert.
Abschluss, Prüfseite und Sperre lesen einen Monat dafür aus denselben Stempelungen: von sechs
Monaten und zwei Tagen vor ihm bis zwei Tage nach ihm.

### Korrektur als Gegeneintrag

Fällt nach dem Abschluss ein Fehler auf, tragen Inhaber oder Planer einen **Gegeneintrag** ein: den
Tag, die Minuten (mit Minus zieht er ab) und einen Grund. Der abgeschlossene Monat und sein
Prüfwert bleiben, wie sie sind. Der Gegeneintrag zählt im laufenden Monat: Seine Minuten gehen in
Ist und Saldo dieses Monats ein. Er steht auf dessen Stundenzettel und auf der Prüfseite des
abgeschlossenen Monats als Korrektur, nicht als Abweichung.

## Stundenzettel

Der Stundenzettel ist ein PDF (A4, Deutsch) mit den Tagen und ihren genehmigten Abwesenheiten
(Urlaub, krank, halber Tag), Soll, Ist und Saldo je Tag wie in der Tabelle (Feiertag nach R-33 mit Namen, Gutschrift in der Dauer und als Hinweis), den Befunden mit Norm, den Gegeneinträgen, im Monat eines Stichtags dem Startsaldo von Überstunden und Resturlaub ([Salden zum Stichtag](konten.md#salden-zum-stichtag), vom Prüfwert gedeckt), wer bestätigt und wer abgeschlossen hat, und dem Prüfwert. Jede Person
lädt ihn jederzeit unter **Stundenzettel (PDF)** herunter; vor dem Abschluss ist er als Entwurf
gekennzeichnet und trägt noch keinen Prüfwert.

Soll rechnet die Tageszeilen bei jedem Herunterladen neu, auch für abgeschlossene Monate. Ein erneut
heruntergeladener Zettel kann deshalb anders aussehen als der damals verschickte; der gespeicherte
Inhalt des Abschlusses und der Prüfwert bleiben unverändert.

Beim Abschluss schickt Soll den Stundenzettel per Mail an die Person, wenn die Instanz Mail
eingerichtet hat und die Person eine E-Mail-Adresse hat (wer per Link ohne E-Mail eingeladen
wurde, hat keine). Die App sagt dem Inhaber, ob die Mail rausging.

Soll und Ist sind „nicht hinterlegt“, wenn an einem Tag der Beschäftigung weder ein
Arbeitszeitmodell noch [Soll aus dem Plan](dienstplan.md#soll-aus-dem-plan) gilt oder der Betrieb
weder Standort noch Bundesland hat; eine Summe mit Lücke wäre geschätzt. Den Monat abschließen kann
der Betrieb trotzdem, denn die Aufzeichnung der Zeiten verlangt das Gesetz (§ 16 Abs. 2 ArbZG, § 17
MiLoG) unabhängig vom Soll.

## Prüfwert und Prüfseite

Der Prüfwert sieht so aus: `Nr. 1234 · 3f98…` (Nummer und 64 Zeichen). Er ist das Kettenglied, mit
dem der Abschluss in der [Audit-Kette](audit-kette.md) steht, und jede Person hat für jeden Monat
ihren eigenen.

Auf der **Prüfseite** (`/pruefen`, der Link steht auf dem Stundenzettel) gibt man den Prüfwert ein.
Sie braucht keine Anmeldung: Auch wer ausgeschieden ist, oder eine Prüferin von Zoll oder
Arbeitsschutz, prüft einen Stundenzettel. Die Antwort ist

- **Übereinstimmend**: der Monat ist so, wie er abgeschlossen wurde, oder
- **Abweichung**, mit dem Grund:
    - die Tage, deren Stempelungen, Soll oder Abwesenheiten seit dem Abschluss anders sind,
    - die Audit-Kette bis zu diesem Prüfwert ist nicht mehr dieselbe (etwa neu berechnet),
    - der Abschluss selbst wurde geändert.

Monat, Name und geänderte Tage zeigt die Prüfseite nur zu einem Prüfwert, dessen Kettenglied noch
stimmt: Wer ihn hat, hat den Stundenzettel bekommen.

Nach Ablauf der Aufbewahrungsfrist (unten) antwortet die Prüfseite **Echt, Inhalt nach Ablauf der
Frist entfernt**, mit Monat, Tag des Abschlusses, Tag der Aussonderung und Frist, aber ohne Namen.
Das gilt nur, wenn die Aussonderung selbst in der Kette steht, nicht in der Zukunft datiert ist, zum
Abschluss passt und nicht vor Ablauf der Frist kam; sonst bleibt es eine Abweichung.

## Aufbewahrung und Aussonderung

Jeder abgeschlossene Monat einer Person wird aufbewahrt, solange das Gesetz es verlangt, und danach
entfernt (Art. 5 Abs. 1 lit. e und Art. 17 DSGVO):

| Monat | Frist | Grund |
| --- | --- | --- |
| an einem Tag (auch einem, den ein im Monat gebuchter Gegeneintrag korrigiert) Stundenlohn, Minijob, ein Zuschlag oder kein Arbeitszeitmodell | 8 Jahre | das Lohnbüro bucht aus ihm Stunden oder Beträge; er ist Buchungsbeleg (§ 147 Abs. 1 Nr. 4, Abs. 3 Satz 1 AO, § 257 Abs. 4 HGB) |
| sonst (fester Monatslohn ohne Zuschläge) | 2 Jahre | Aufzeichnung der Arbeitszeit (§ 16 Abs. 2 ArbZG, § 17 Abs. 1 MiLoG) |

Die Frist beginnt mit dem Ende des Kalenderjahres, in dem der Monat abgeschlossen wurde: Oktober 2026,
abgeschlossen im November 2026, ohne Lohnbezug, wird am 1. Januar 2029 entfernt. Ein Monat, der nie
abgeschlossen wurde, wird nicht entfernt.

Der Server prüft das beim Start und dann alle sechs Stunden. Er entfernt einen Monat nach dem anderen
und beantwortet dazwischen Anfragen, denn am 1. Januar werden alle Monate eines Jahres zugleich fällig. Entfernt werden die Stempelungen des
Monats (jede Fassung einer korrigierten Stempelung mit; eine entfernte Stempelung mit dem Monat der Schicht, zu der sie gehörte), die in ihm gebuchten Gegeneinträge, die
Bestätigungen und der Abschluss, die Abwesenheiten, die ganz in entfernten Monaten liegen (auch
abgelehnte und zurückgezogene Anträge; eine Abwesenheit, die in einen noch aufbewahrten Monat reicht,
bleibt bis zu dessen Ende), und mit ihnen der gespeicherte Inhalt ihrer Einträge in der
[Audit-Kette](audit-kette.md). Die Einträge selbst bleiben, denn sie enthalten nur den Hash des
Inhalts: Die Kette prüft danach fehlerfrei, und jeder Prüfwert passt weiter zu seinem Eintrag. Die
Aussonderung steht selbst in der Kette, als eigener Eintrag je entfernter Zeile und als Zeile, die
festhält, welcher Monat welcher Person mit welcher Frist entfernt wurde, ohne seinen Inhalt.

Der Monat bleibt danach gesperrt: Niemand kann in ihm nachtragen, bestätigen oder abschließen. Die
Monatsansicht zeigt nur noch, dass und wann sein Inhalt entfernt wurde; einen Stundenzettel gibt es
nicht mehr. Würde das Entfernen die Aufzeichnungen eines anderen, noch aufbewahrten Monats ändern
(etwa eine Nachtschicht über den Jahreswechsel), wartet der Monat, bis auch dieser entfernt wird.

Soll weiß nicht, ob für ein Jahr noch eine Steuerfestsetzung offen ist; dann läuft die Frist nicht ab
(§ 147 Abs. 3 AO). Wer eine Außenprüfung hat, legt vorher eine [Sicherung](installation.md#sicherung) an.

## Verfahrensdokumentation

Für die [Verfahrensdokumentation](verfahrensdokumentation.md) nach den GoBD (BMF-Schreiben vom
28.11.2019, Rz. 107 ff. und 151 ff.), die Soll aus dem Stand des Betriebs erzeugt, beschreibt dieser
Abschnitt, wie der Monatsabschluss Unveränderbarkeit herstellt. Der Text
zum Prüfwert folgt dem Baustein `pruefwert` aus `packages/gobd-kern/src/verfahrensdoku/kern.ts` in
[Speicherstadt/bausteine](https://github.com/Speicherstadt/bausteine/tree/main/packages/gobd-kern), erweitert um den Bezug auf den Monat.

**Prüfwert.** Der Prüfwert ist Nummer und Hash des Eintrags im Protokoll, mit dem der Monat einer
Person abgeschlossen wurde. Außerhalb des Servers aufbewahrt, auf dem Stundenzettel der Person,
zeigt er später, ob das Protokoll bis zu diesem Eintrag nachträglich verändert wurde.

**Inhalt des Abschlusses.** Der Eintrag schreibt eine Zeile mit dem Inhalt des Monats als
kanonischem JSON (Stempelungen je Arbeitstag, Minuten des Arbeitszeitmodells und bei Soll aus dem
Plan `planMinuten` je Tag, Soll und Ist, Befunde mit Norm, Gegeneinträge) und dessen SHA-256. Der
Hash der Zeile steht im Eintrag, der Hash des Eintrags im Prüfwert; damit deckt der Prüfwert genau
diesen Monat dieser Person.

**Prüfung.** Die Prüfseite rechnet die Kette bis zum Eintrag nach, vergleicht die Zeile des
Abschlusses mit dem Hash im Eintrag und die Aufzeichnungen des Monats, wie sie die Datenbank heute
hält, mit denen im Abschluss. Eine Änderung an der Datenbank vorbei verhindert das nicht; es macht
sie sichtbar (Rz. 60). Gegen den, der den Server betreibt, schützt der Prüfwert in der Hand der
Beschäftigten, den er nicht mehr ändern kann.

**Sperre und Korrektur.** Nach dem Abschluss lehnt der Server jede Schreiboperation ab, die den
Monat ändern würde; eine Korrektur ist ein Gegeneintrag mit Grund in einer eigenen Tabelle, der
ebenfalls im Protokoll steht (Rz. 58 f.: Änderungen bleiben nachvollziehbar, der ursprüngliche
Inhalt bleibt erhalten).

## Für Entwickler

Die Endpunkte liegen unter `/api/v1/arbeitszeit/monat` und sind gesperrt, solange das Modul
Arbeitszeit aus ist; die Prüfseite liegt außerhalb davon.

| Endpunkt | Was | Wer |
| --- | --- | --- |
| `GET /monat?monat=JJJJ-MM&nutzerId=` | der Monat: Inhalt (abgeschlossen oder heute), offene Tage, Bestätigung, Abschluss mit Prüfwert, geänderte Tage, `tageswerte` (je Tag `sollMinuten`, `feiertag` und `gutschriftMinuten` nach R-33, beim Lesen berechnet und nicht Teil des Inhalts), `abschliessbarAb` (vor diesem Zeitpunkt kein Abschluss, sonst `null`), `ausgesondert` (`am`, `abgeschlossenAm`, `jahre` nach der Aussonderung, sonst `null`) | selbst; andere: Inhaber, Planer, Lohnbüro |
| `GET /monat/uebersicht?monat=JJJJ-MM` | der Stand aller Personen, nach Namen: `bestaetigung` (`am`, `gueltig`), `abgeschlossenAm`, `offeneTage`, `abschliessbarAb`, `verstoesse`, `hinweise`, `saldoMinuten`, `gesammelt` (darf mit anderen zusammen abgeschlossen werden). Mit 50 Personen und fast zwei Jahren Stempelungen 1 bis 2 s; zwischen zwei Personen lässt der Server andere Anfragen vor | Inhaber, Planer |
| `GET /monat/stundenzettel?monat=&nutzerId=` | der Stundenzettel als PDF; `410 ausgesondert` nach der Aussonderung | wie oben |
| `POST /monat/bestaetigen` | `{ monat }`: der eigene Monat, wie er heute steht | selbst |
| `POST /monat/abschliessen` | `{ monat, nutzerId, grund?, gesammelt? }`, schickt den Stundenzettel per Mail; Antwort mit `mail`; mit `gesammelt: true` (aus der Liste, eine Anfrage je Person, ohne `grund`) 409 `auffaellig` bei einem Befund oder ohne Soll; vor `abschliessbarAb` 409 `{ fehler: "schicht_kann_weiterlaufen", ab }` | Inhaber |
| `POST /monat/gegeneintrag` | `{ nutzerId, tag, minuten, grund }` zu einem Tag eines abgeschlossenen Monats | Inhaber, Planer |
| `POST /api/v1/pruefen` | `{ betriebId, pruefwert }` → `uebereinstimmend`, `abweichung` (mit `grund` und `tage`), `ausgesondert` (mit `monat`, `abgeschlossenAm`, `ausgesondertAm`, `jahre`), `unlesbar`, `unbekannt` | alle, ohne Anmeldung, höchstens 60 Aufrufe in der Minute je Adresse (429 `zu_viele`) |

Die Tabelle `monatsabschluesse` hat je Schritt eine Zeile (`bestaetigt`, `abgeschlossen`) mit dem
Inhalt als kanonischem JSON und seinem SHA-256; ein eindeutiger Index auf `sperrt` lässt je Person
und Monat einen Abschluss zu. `korrekturen` hält die Gegeneinträge. Beide stehen in der
Audit-Kette und werden nur angefügt. Den Inhalt baut `monatsinhalt.ts` als reine Funktion, mit
Testvektoren, das Fenster, aus dem ein Monat gelesen wird, `lesefenster()`; die Sperre prüft
`aenderungGesperrt()` vor jeder Schreibfunktion für Stempelungen, `abwesenheitGesperrt()` vor jeder
für Abwesenheiten und `schichtGesperrt()` vor Änderungen und Veröffentlichungen von Schichten in
Plan-Soll-Monaten. Ein Tag mit Abwesenheit trägt im Inhalt `abwesenheiten` (Art, halber Tag,
Kind, an einem Tag mit Urlaub auch „Bescheinigung liegt vor“), ein Tag mit Soll aus dem Plan
zusätzlich `planMinuten`; ein Tag ohne hat die jeweiligen Schlüssel nicht, so behalten frühere
Monate ihren Inhalt und ihren Prüfwert. Die Aussonderung (`aussonderung.ts`,
die Frist in `aufbewahrung.ts`) löscht über `aussondern` des Schreibers der Kette, der mit der Zeile
die gespeicherten Inhalte ihrer Glieder entfernt, und schreibt `aussonderungen`.

Mail kommt über SMTP aus `SOLL_SMTP_URL` (etwa `smtps://soll:geheim@mail.example.de:465`) mit dem
Absender aus `SOLL_MAIL_VON`; beide zusammen oder keins. Die Tests schicken an einen SMTP-Testserver.
