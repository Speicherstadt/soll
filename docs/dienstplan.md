---
title: "Dienstplan für kleine Betriebe"
description: >-
  Die Woche je Standort planen: Vorlagen, Bedarf je Rolle, Prüfung beim Einplanen, Veröffentlichen,
  Kalender-Abo und Schichten tauschen.
---

# Dienstplan

Mit dem Modul **Dienstplan** plant der Betrieb die Schichten einer Woche, je Standort. Das Modul
schaltet der Inhaber in der Einrichtung („Schichten oder Plan“) oder später unter Einstellungen.
Ist es aus, lehnt der Server jede Anfrage an den Dienstplan ab, nicht nur die App blendet ihn aus;
die geplanten Schichten bleiben erhalten.

![Der Dienstplan einer Woche im Café am Desktop](assets/screenshots/dienstplan-light-desktop.png#only-light)
![Der Dienstplan einer Woche im Café am Desktop](assets/screenshots/dienstplan-dark-desktop.png#only-dark)

## Wer was sieht

| Rolle | Dienstplan |
| --- | --- |
| Inhaber, Planer | planen: Vorlagen, Schichten, Bedarf; sehen den Entwurf; geben einen Tausch frei |
| Mitarbeiter, Lohnbüro, Betriebsrat | sehen nur veröffentlichte Schichten; bieten eigene zum Tausch an und übernehmen angebotene |
| Externe, Geräte | nichts |

Alles, was geplant wird, ist zunächst ein **Entwurf**. Den sehen nur Inhaber und Planer; im Kopf
der Woche steht dann „Entwurf“. Erst das [Veröffentlichen](#veroffentlichen) macht Schichten für die
Beschäftigten sichtbar, in der App und in ihrem Kalender. Wer nicht plant, sieht auch keine
Mitgliederliste, sondern nur die Personen, die in der Woche eine veröffentlichte Schicht haben.

Soll zeigt im Plan keine Summen je Person, etwa geplante Stunden oder Auslastung: Eine Auswertung
je Person gibt es nur, wenn der Betrieb sie eingeschaltet hat (§ 87 Abs. 1 Nr. 6 BetrVG).

Ein Standort mit Schichten oder Bedarf lässt sich nicht entfernen (409 `verplant`). Jede Änderung im Dienstplan steht in der
[Audit-Kette](audit-kette.md).

## Die Woche

Die Woche läuft von Montag bis Sonntag, im Kopf steht die Kalenderwoche nach ISO 8601 (die Woche mit
dem ersten Donnerstag des Jahres ist KW 1). Am Desktop ist der Plan ein Raster: Personen als Zeilen,
Tage als Spalten, die Schichten als Blöcke mit Uhrzeit, Vorlage und Rolle.

Unten steht eine eigene Zeile **Offen** für Schichten, für die noch niemand eingeplant ist. Hat der Betrieb mehrere
Standorte, wählt der Kopf den Standort; jede Schicht gehört zu genau einem.

Am Handy zeigt der Plan einen Tag zur Zeit: oben die sieben Tage der Woche zum Antippen, darunter,
wer an dem Tag arbeitet.

### Feiertage

Ein [gesetzlicher Feiertag](feiertage.md) steht mit Namen im Kopf seines Tages: in Tag, Woche und Monat, im
Vollbild und im Ausdruck. Am Handy nennt die Woche ihre Feiertage zusätzlich in einer Zeile unter den sieben
Tagen. Alle, die den Plan lesen, sehen sie, auch wenn noch keine Schicht veröffentlicht ist.

Maßgeblich ist der Standort des Plans mit seinem Bundesland und seinen Regionen: Wechselt der Kopf von Hamburg
nach München, erscheint der 6. Januar als „Heilige Drei Könige“.

Heiligabend und Silvester sind keine gesetzlichen Feiertage und stehen deshalb nicht da. Für ein Jahr, das nicht
hinterlegt ist (vor 1995), zeigt der Plan keinen Feiertag. Die Namen sind in jeder Sprache deutsch, wie in der
Monatsübersicht.

## Schichtvorlagen

Unter **Vorlagen** legt der Planer Schichten an, die immer wiederkehren, etwa „Früh“ 7:00 bis 15:00
an der Theke oder „Spät“ 14:00 bis 22:00 im Service: Name, Beginn, Ende, Pause in ganzen Minuten und
Rolle. Eine Vorlage lässt sich ändern und entfernen; Schichten, die schon aus ihr geplant sind,
behalten ihre Zeiten.

## Planen, ziehen und ablegen

- **Aus einer Vorlage**: Am Desktop eine Vorlage aus der Leiste über dem Plan auf einen Tag einer
  Person ziehen (oder auf „Offen“).
- **Von Hand**: Das „+“ in einer Zelle öffnet „Schicht hinzufügen“: Vorlage oder eigene Zeiten,
  Tag, Person oder offen, Pause und Rolle.
- **Verschieben mit der Maus**: Den Block auf einen anderen Tag oder eine andere Person ziehen.
- **Verschieben mit der Tastatur**:
    1. Den Griff neben dem Block fokussieren und mit Enter aufnehmen.
    2. Mit den Pfeiltasten Person (hoch, runter) und Tag (links, rechts; Pos1 und Ende für Montag und Sonntag)
       wählen.
    3. Mit Enter ablegen oder mit Escape abbrechen. Ein Screenreader hört dabei jedes Ziel.
- **Ändern und entfernen**: Ein Klick auf den Block öffnet die Schicht; dort lassen sich alle
  Angaben ändern, auch Tag und Person, und die Schicht entfernen.

Beim Verschieben bleibt die Uhrzeit, nicht die Dauer: Eine Schicht von 22:00 bis 6:00 bleibt 22:00
bis 6:00, auch wenn sie in die Nacht der Zeitumstellung rückt.

## Bedarf je Rolle und Standort

Unter **Bedarf** legt der Planer fest, wie viele Personen einer Rolle an einem Wochentag von wann bis
wann am Standort gebraucht werden, etwa „Montag 14:00 bis 22:00, Service, 2“. Der Bedarf gilt jede
Woche. Unter dem Plan steht, für jeden Tag der Woche, ob er gedeckt ist:

- Gezählt werden die eingeplanten Schichten derselben Rolle am selben Standort. Maßgeblich ist der
  Moment mit den wenigsten Personen.
    - Zwei Schichten nacheinander (7:00 bis 15:00 und 14:00 bis 22:00) decken einen Bedarf von 10:00 bis 22:00 einmal;
      eine Lücke dazwischen lässt ihn ungedeckt.
    - Wer zur selben Zeit zweimal eingeplant ist, zählt als eine Person.
- Eine Nachtschicht vom Vortag zählt mit, soweit sie in den Bedarf reicht; ebenso zählt für einen
  Bedarf am Sonntag über Mitternacht eine Schicht vom Montag der nächsten Woche.
- Offene Schichten decken nichts, sie werden aber daneben genannt.
- „fehlt 1“ steht als Wort neben der Farbe, nie nur als Farbe.

Die Rolle ist ein kurzer Text wie „Service“ oder „Küche“ und muss in Bedarf und Schicht gleich
geschrieben sein; die App schlägt die Rollen der Vorlagen vor.

## Zeit, Mitternacht und Zeitumstellung

- Eine Schicht speichert Beginn und Ende als Zeitpunkte (UTC-Millisekunden) und den Tag, an dem sie
  beginnt. Dieser Tag ist ihr **Arbeitstag**, auch wenn sie über Mitternacht geht; ein Ende vor dem
  Beginn liegt am nächsten Tag.
- Beginn und Ende werden auf der Uhr in Berlin eingegeben. Eine Nachtschicht von 22:00 bis 6:00 hat
  in der Nacht auf den letzten Sonntag im März 7 Stunden, in der Nacht auf den letzten Sonntag im
  Oktober 9 Stunden.
- Eine Uhrzeit, die es wegen der Zeitumstellung nicht gibt (2:30 am letzten Sonntag im März), lehnt
  der Server ab. Von der doppelten Stunde im Oktober gilt die erste, in Sommerzeit.
- Eine Pause, die so lang ist wie die Schicht, lehnt der Server ab, auch in einer Vorlage; Minuten
  nur ganz.

## Veröffentlichen

„Veröffentlichen“ im Kopf der Woche (nur Inhaber und Planer, nur solange die Woche einen Entwurf
hat) gibt alle Entwürfe der gezeigten Woche am gezeigten Standort frei, in einem Schritt. Entwürfe
anderer Wochen und Standorte bleiben Entwurf. Danach steht unter dem Kopf, wie viele Schichten
veröffentlicht und wie viele Personen benachrichtigt wurden.

- **Benachrichtigung**: Jede Person mit einer neu veröffentlichten Schicht bekommt eine Nachricht,
  einmal je Veröffentlichung. Wer veröffentlicht, bekommt keine; offene Schichten melden niemandem etwas.
    - per Web Push auf jedes Gerät, auf dem sie Erinnerungen eingeschaltet hat, in der Sprache der App dort;
    - hat sie kein Gerät, per Mail (auf Deutsch, mit Link auf die Woche), wenn der Betrieb Mail eingerichtet hat, ihre
      Adresse Mail empfängt und sie Mail in den [Erinnerungen](erinnerungen.md) nicht ausgeschaltet hat.
- **Später ändern**: Eine veröffentlichte Schicht bleibt veröffentlicht, auch wenn sie sich ändert;
  die Änderung sehen die Beschäftigten sofort.
    - Die Person bekommt „Schicht geändert“. Wird sie einer anderen Person gegeben, bekommt die bisherige „Schicht
      entfällt“ und die neue „Neue Schicht“.
    - Eine entfernte veröffentlichte Schicht meldet „Schicht entfällt“. Eine Änderung an einem Entwurf meldet niemandem
      etwas, ebenso eine Änderung, die nichts ändert.
- **Mitteilung nach § 12 TzBfG**: Der Zeitpunkt der Veröffentlichung steht an der Schicht. Bei
  Arbeit auf Abruf ist er die Mitteilung, und jede spätere Änderung einer veröffentlichten Schicht
  ist eine neue Mitteilung (siehe [Arbeit auf Abruf](#prufung-beim-einplanen)).

## Schichten im eigenen Kalender

Jeder, der den Plan liest, kann seine veröffentlichten Schichten in seiner Kalender-App sehen
(Apple Kalender, Google Kalender, Outlook, Thunderbird): **Kalender** im Kopf des Plans, dann **Link
erstellen**. Der Link erscheint nur dieses eine Mal; „In Kalender-App öffnen“ legt das Abo an, oder
man kopiert ihn und fügt ihn in der Kalender-App als Kalender-Abo per URL ein.

- **Geheim**: Der Link enthält ein zufälliges Token aus 32 Bytes. Soll speichert davon nur den
  SHA-256, wie bei den [Zugängen zur API](api.md); wer die Datenbank liest, kann den Link nicht
  wiederherstellen.
- **Nicht weitergeben**: Wer den Link kennt, sieht die Schichten.
- **Neu und widerrufen**: „Neuer Link“ ersetzt den alten, der sofort nichts mehr zeigt;
  „Link widerrufen“ beendet das Abo. Je Person und Betrieb gibt es einen Link. Ein Link entsteht
  nur in der App mit Anmeldung, nicht über ein API-Token.
- **Was drin steht**: nur die eigenen veröffentlichten Schichten ab sechs Wochen vor heute, an allen
  Standorten des Betriebs, mit Rolle, Standort und Pause.
    - Keine Entwürfe, keine Kollegen, keine offenen Schichten und keine Abwesenheiten (Urlaub oder Krankheit gehören
      nicht in den Kalender eines fremden Anbieters, Art. 9 DSGVO).
    - Eine entfernte Schicht verschwindet beim nächsten Abruf. Die Wörter stehen in der Sprache, die die App beim
      Erstellen des Links hatte.
- **Gesperrt**: Ist das Modul Dienstplan aus, antwortet der Link mit 403; ist die Person nicht mehr
  Mitglied des Betriebs, mit 404. Das Token steht nie im Log.
- **Format**: iCalendar nach [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545): jede Zeile endet
  mit CRLF und wird nach 75 Bytes gefaltet, ohne ein Zeichen zu teilen; Text wird maskiert.
    - Alle Zeiten in UTC (`20261123T130000Z`): So behält eine Nachtschicht in der Nacht der Zeitumstellung ihre echte
      Länge von 7 oder 9 Stunden und die Kalender-App zeigt sie in ihrer Zeitzone.
    - Die `UID` ist die Kennung der Schicht und bleibt; `CREATED`, `LAST-MODIFIED`, `DTSTAMP` und `SEQUENCE` kommen aus
      der [Audit-Kette](audit-kette.md) (erster und letzter Eintrag der Schicht, Zahl der Änderungen).
    - Kalender-Apps fragen etwa stündlich nach (`REFRESH-INTERVAL`).

## Schichten tauschen

Wer eine veröffentlichte Schicht hat und nicht kann, bietet sie unter **Schichttausch** unter dem
Plan an; eine Kollegin übernimmt sie, und Inhaber oder Planer geben den Tausch frei.

- **Anbieten**: „Schicht anbieten“ zeigt die eigenen veröffentlichten Schichten, die noch nicht
  begonnen haben. Je Schicht gibt es ein offenes Angebot.
    - Angeboten wird an alle, die sie übernehmen können (wer im Betrieb stempelt und den Plan liest), oder an eine
      Kollegin mit Namen; dann sehen das Angebot nur die beiden und wer plant.
    - Einen Grund fragt Soll nicht ab: Niemand muss sagen, warum er nicht kann, und ein Grund lüde dazu ein, von
      Krankheit zu schreiben (Art. 9 DSGVO).
- **Übernehmen**: Wem das Angebot gilt, tippt „Übernehmen“. Wer zur selben Zeit schon eine
  Schicht hat, kann nicht übernehmen. Bis zur Freigabe bleibt die Schicht bei der bisherigen Person,
  in der App und in ihrem Kalender.
- **Freigeben oder ablehnen**: Inhaber und Planer sehen jede übernommene Schicht mit der
  [Prüfung](#prufung-beim-einplanen) für die Person, die sie übernimmt, als hätte sie die Schicht schon.
    - Geprüft werden Ruhezeit und Höchstarbeitszeit nach dem Arbeitszeitgesetz, Jugendarbeitsschutz, Mutterschutz und
      die übrigen Regeln des Plans, mit Norm. Ein Befund warnt, er sperrt nicht.
    - Die Befunde sehen nur, wer freigibt, nie die beiden Kollegen.
    - „Freigeben“ gibt die Schicht der neuen Person, in einem Schritt mit dem Tausch in der
      [Audit-Kette](audit-kette.md); „Ablehnen“ verlangt einen Grund, den beide lesen.
- **Ohne Freigabe**: Der Inhaber kann einstellen, dass eine Übernahme sofort gilt.
    - Das gilt nur, solange die Prüfung für die übernehmende Person keinen Verstoß findet und sie zur selben Zeit keinen
      Entwurf hat; sonst wartet auch dann der Tausch auf die Freigabe, und wer plant, sieht den Grund.
- **Zurückziehen, Ablauf, Änderung**: Wer anbietet, zieht das Angebot zurück, solange es nicht
  entschieden ist. Ein Angebot läuft ab, wenn die Schicht beginnt, und verschwindet aus der Liste.
    - Ändert oder entfernt der Planer die Schicht, ist ein offenes Angebot hinfällig: Wer übernommen hat, hat der
      Schicht zugestimmt, wie sie war.
- **Mitteilung nach § 12 TzBfG**: Die Freigabe ist eine Änderung der veröffentlichten Schicht und
  damit eine neue Mitteilung (wie unter [Veröffentlichen](#veroffentlichen)); vor der Freigabe prüft
  Soll mit dem heutigen Tag.
- **Benachrichtigung**: Über dieselben Wege wie beim Veröffentlichen (Web Push, ohne Gerät Mail), nie an den, der den
  Schritt tut:
    - ein Angebot an alle, denen es gilt;
    - eine Übernahme an die anbietende Person und an alle, die freigeben;
    - Freigabe und Ablehnung an beide, ein Zurückziehen an die Person, die übernommen hatte.

    Die Nachricht nennt nur Tag und Uhrzeit der Schicht, keinen Namen und keinen Grund, und ersetzt auf dem Gerät die
    vorige Nachricht zu derselben Schicht.
- **Kalender**: Nach der Freigabe verschwindet die Schicht aus dem Kalender der bisherigen Person
  und steht im Kalender der neuen, mit höherer `SEQUENCE`.
- **Auskunft**: Die [Auskunft](pruefexport.md#auskunft-nach-art-15-dsgvo) nennt jeden Tausch, den jemand angeboten, an ihn
  gerichtet bekommen oder übernommen hat, ohne die andere Person und ohne den, der entschied.
    - Auch in der Audit-Kette steht bei einem Tausch, was jemand anderes schrieb, nur als „eine andere Person“, auch
      der Wechsel der Person an der Schicht selbst.

## Prüfung beim Einplanen

Soll prüft jede geplante Schicht mit denselben Regeln wie gestempelte Zeiten ([Regelwerk](regeln.md)), sobald sie im
Plan steht:

| Geprüft nach | Regeln |
| --- | --- |
| Arbeitszeitgesetz | R-02 bis R-09 |
| Mindestlohn und Minijob-Grenze | R-14, R-32 |
| Jugendarbeitsschutz | R-15 bis R-20 |
| Mutterschutz | R-21 |
| Arbeit auf Abruf, § 12 TzBfG | R-22 |

Nicht im Plan geprüft werden die Regeln, die nur Stempelungen betreffen (R-01, R-10, R-13), und Bereitschaft
(R-11, R-12).

- **Plan und Ist**: Tage vor heute kommen aus den Stempelungen, heute und später aus dem Plan.
    - Geprüft wird, als wäre der Plan bis zum Ende seines letzten Tages gearbeitet; so zählt die Ruhezeit nach der
      gestrigen Spätschicht ebenso wie der Durchschnitt des Ausgleichszeitraums bis zum letzten geplanten Tag.
    - Ein Befund steht an den geplanten Schichten der Tage, die er nennt. Hat jemand an einem vergangenen Sonntag
      gearbeitet und lässt der Plan in dessen Zeitraum keinen freien Werktag mehr (Ersatzruhetag, R-09), steht er an
      den geplanten Schichten dieses Zeitraums.
    - Schichten an anderen Standorten zählen als Arbeitszeit mit, die Feiertage kommen vom Standort der gezeigten
      Woche. Ganze Tage Urlaub und Krankheit sind im Ausgleichszeitraum neutral (R-03), wie im Monat.
- **Lohnwechsel im Monat**: Ändert sich der Lohn oder der Minijob mitten im Monat, prüft der Plan für
  diesen Monat weder Mindestlohn noch Minijob-Grenze: Wie sich ein Monatslohn aufteilt, steht nicht
  im Modell.
- **Pause**: Der Plan nennt die Länge der Pause, nicht ihre Lage. Soll legt sie in die Mitte der
  Arbeitszeit, die günstigste Lage.
    - Gemeldet wird „über 6 h ohne Pause“ nur, wenn es keine Lage gibt, die das vermeidet. Eine Pause unter 15 Minuten
      ist Arbeitszeit (§ 4 Satz 2 ArbZG).
- **Geteilter Dienst**: Zwei Schichten einer Person mit weniger als 9 h Abstand sind eine Schicht
  ihres ersten Tages (wie beim Stempeln), die Lücke ist eine Ruhepause.
- **Warnen, nicht sperren**: Ein Befund verhindert das Speichern nicht.
    - Er färbt den Rand des Blocks (Verstoß rot, Hinweis gelb) und zeigt ein Icon mit dem Text im Tooltip.
    - Er steht in **Hinweise zum Plan** unter dem Plan, mit Schwere, Person, Tag und Norm. Am Handy steht der Text im
      Eintrag des Tages.
- **Wer sie sieht**: Befunde sehen nur Inhaber und Planer, nie die Kollegen; ein Befund zum
  Mutterschutz verrät sonst eine Schwangerschaft.
- **Arbeit auf Abruf**: Mitgeteilt ist eine Schicht mit ihrer Veröffentlichung; ein Entwurf
  frühestens heute. Liegen zwischen dem Tag der Mitteilung und dem Tag der Schicht keine vier vollen
  Tage, ist das ein Hinweis: Die Person muss dann nicht kommen.

### Angaben zur Prüfung

Was eine Regel von einer Person braucht, trägt der Inhaber im Plan unter **Angaben zur Prüfung**
ein, und nur das:

- das Geburtsdatum (Jugendliche),
- Nachtarbeit in Wechselschicht (§ 2 Abs. 5 ArbZG),
- Arbeit auf Abruf (§ 12 TzBfG),
- den Zeitraum des Mutterschutzes, ohne zu sagen, ob die Frau schwanger ist oder stillt.

Der Planer sieht die Angaben nicht, nur die Befunde. Lohn und vertragliche Wochenarbeitszeit kommen aus dem
Arbeitszeitmodell. Was nicht eingetragen ist, erlaubt nichts: Schutzfristen, Erklärungen und die Genehmigung nach
§ 28 MuSchG gelten als nicht gegeben.

### Einstellungen zur Prüfung

Unter **Einstellungen → Prüfung** legt der Inhaber fest, was das Gesetz dem Betrieb erlaubt. Ohne
Eintrag gilt die strenge Vorgabe des Gesetzes.

| Einstellung | Vorgabe | Wirkung |
| --- | --- | --- |
| Branche (§ 5 Abs. 2 ArbZG) | keine | in Krankenhaus und Pflege, Gastronomie und Beherbergung, Verkehr, Rundfunk, Landwirtschaft und Tierhaltung Ruhezeit 10 statt 11 Stunden mit Ausgleich |
| Ausnahme für Sonn- und Feiertage (§ 10 Abs. 1 ArbZG) | keine | mit einer Nummer, etwa Nr. 4 für Gaststätten, ist Arbeit am Sonntag erlaubt; die freien Sonntage und der Ersatzruhetag werden weiter geprüft |
| Ausgleichszeitraum (§ 3 ArbZG) | keine Wahl: beide | sechs Kalendermonate oder 24 Wochen |
| Beginn des Ausgleichszeitraums | 1. Januar 2026 | der erste Tag der Zeiträume |

Ein Link kann eine Woche öffnen: `/dienstplan?tag=JJJJ-MM-TT`.

## Soll aus dem Plan

Für Betriebe mit wechselnden Schichten kann der Inhaber unter **Einstellungen → Betrieb → Tagessoll**
**Veröffentlichter Dienstplan** wählen, sodass das Tagessoll ab einem Stichtag nicht aus dem festen
Arbeitszeitmodell, sondern aus den **veröffentlichten Schichten** im Dienstplan kommt (nur bei
eingeschaltetem Modul Dienstplan):

- **Veröffentlicht zählt, Entwurf nicht**: Für jeden Tag zählt die Summe der veröffentlichten
  Schichten der Person (Arbeitszeit ohne Pause, am Tag des Beginns; eine Nachtschicht über die
  Zeitumstellung mit 7 oder 9 Stunden). Ist keine Schicht veröffentlicht, ist das Soll 0:00.
- **Heute, Monat, Abwesenheiten und Stundenzettel**: Das geplante Soll erscheint auf Heute, im Monat
  (markiert mit „Plan“) und auf dem Stundenzettel.
    - Abwesenheiten mit Gutschrift (Urlaub, Krankheit, Kind krank, Sonderurlaub, nicht Überstundenabbau; siehe
      [Konten](konten.md#abwesenheiten)) bekommen dieses Soll gutgeschrieben (bei Krankheit nach dem Ausfallprinzip,
      § 4 Abs. 1 EntgFG).
    - Urlaubstage, Kinderkrankentage und die eAU-Frist nach § 5 Abs. 1 Satz 2 EntgFG richten sich ebenfalls nach den
      geplanten Tagen.
- **Verlauf und Sperre**: Die Einstellung gilt ab einem Tag nach dem letzten abgeschlossenen Monat;
  bereits abgeschlossene Monate behalten ihren Inhalt und ihren Prüfwert.
    - Ist ein Monat mit Soll aus dem Plan abgeschlossen, lassen sich veröffentlichte Schichten darin weder ändern noch
      entfernen, und Entwürfe in diesen Monat lassen sich nicht mehr veröffentlichen (`409 monat_abgeschlossen`).
