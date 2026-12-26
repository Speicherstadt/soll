# Design

Wie Soll aussieht und sich bedient, für Menschen und Agenten. Vorbild ist das Mockup in
[`design/mockup/`](design/mockup/README.md) (Heute, Abwesenheit, Terminal, Dienstplan,
Monatsabschluss, Einrichtung) und der Look von Kennwort und Kontext: ruhig, kompakt, Zinc-Grautöne,
Geist. `packages/ui` übernimmt die Komponenten von Kennwort. Bei Widerspruch gilt diese Datei.
Eine neue Regel kommt im selben Pull Request hierher wie die Änderung, die sie braucht.

## Grundsätze

- **Ein Tipp zum Stempeln**: Kommen, Pause und Gehen sind der größte Knopf der Ansicht, am Handy
  und am Terminal mit dem Daumen erreichbar.
- **Befund mit Norm**: Ein Hinweis nennt, was fehlt, und die Norm dazu („Pause fehlt noch 15 min ·
  § 4 ArbZG“). Grün heißt geprüft und in Ordnung, sonst nichts: Ein Tag ohne Stempelung ist nicht geprüft und bleibt grau.
- **Kontrolle sichtbar machen**: Was der Betrieb sieht, sieht auch die Person selbst: Änderungen an
  ihren Zeiten mit Grund, eine eingeschaltete Auswertung, der Stand des Monatsabschlusses.
- **Ruhig und dicht**: viel Information auf wenig Platz; keine Verläufe, keine Schatten außer bei
  schwebenden Elementen (Menüs, Dialoge).
- **Eine Hauptaktion je Ansicht**, dunkel gefüllt; alles andere umrandet oder als Icon-Knopf.

## Farben

Tailwind 4 mit Zinc als Grundpalette; alle Werte als CSS-Variablen, hell und dunkel, wie in
Kennwort.

| Token | Hell | Dunkel | Wofür |
| --- | --- | --- | --- |
| `--background` | `#ffffff` | `#09090b` | Fläche |
| `--muted` | `#fafafa` | `#18181b` | Seitenleiste, Fußzeilen, freie Tage im Plan |
| `--accent` | `#f4f4f5` | `#27272a` | gewählte Zeile, Wochenende im Plan |
| `--border` | `#e4e4e7` | `#27272a` | Linien, Kartenrahmen |
| `--control-border` | `#878790` | `#71717a` | Rahmen interaktiver Felder, Checkboxen, Outline-Knöpfe (mindestens 3:1) |
| `--foreground` | `#09090b` | `#fafafa` | Text |
| `--muted-foreground` | `#71717a` | `#a1a1aa` | Nebentext (mindestens 4,5:1) |
| `--primary` | `#18181b` | `#fafafa` | Hauptknopf |
| `--primary-foreground` | `#fafafa` | `#18181b` | Text auf `--primary` |
| `--success` | `#15803d` | `#4ade80` | eingestempelt, Tag ohne Befund, Monat abgeschlossen |
| `--success-surface` | `#dcfce7` | `#052e16` | Haken „Gestempelt“ am Terminal |
| `--warning` | `#b45309` | `#fbbf24` | Hinweis (etwa 8 h überschritten) |
| `--warning-surface` | `#fef3c7` | `#422006` | Badge „Hinweis“ |
| `--danger` | `#b91c1c` | `#f87171` | Verstoß, Löschen, Fehler |

**Farbe eines Auftrags**: acht feste Werte aus `packages/arbeitszeit/src/projektzeit/farben.ts`,
ein Wert für hell und dunkel mit mindestens 3:1 zu jeder Fläche (dort getestet), als Punkt vor dem
Namen, nie ohne den Namen; kein freier Farbwert, kein Rot und kein Bernstein (Verstoß, Hinweis).

Kein Rot/Grün als einziges Merkmal: dazu immer Text oder Icon. Text auf `--warning-surface` steht in `--foreground`, auch der Nebentext: `--muted-foreground` erreicht dort keine 4,5:1.

## Schrift und Maße

- **Geist** für Text, **Geist Mono** für Uhrzeiten und Dauern in Tabellen und am Terminal;
  selbst ausgeliefert. Ziffern immer gleich breit (`tabular-nums`).
- Dauern als `7:30`, nie als Dezimalzahl in der Oberfläche; Exporte schreiben, was das Zielformat
  verlangt.
- Größen: 12 px Nebentext, 13 px Text am Desktop, 15 px am Handy, 28 px Titel am Handy; die laufende
  Zeit beim Stempeln 40 px, am Terminal 64 px.
- Abstände im 4-px-Raster; Radien 6 px Knöpfe, 8 px Felder, 12 px Karten.
- Icons: aus `lucide` über `Icon` in `packages/ui` (`lucide-solid` trägt kein Solid 2), 16 px am
  Desktop, 20–24 px am Handy und Terminal.

## Aufbau

**Desktop (ab `md`)**: Seitenleiste mit Betrieb und Standort, Bereichen (Heute, Zeiten, Abwesenheiten,
Dienstplan, Projekte, Auswertungen, Einstellungen) · Inhalt mit Kopf (Titel, Zeitraum, Hauptaktion).

Seitenleiste und Tab-Leiste zeigen nur die Bereiche der Module des Betriebs, Auswertungen nur, wem es
dort etwas zeigt; das Terminal hat keinen
Bereich.

**Handy (unter `md`)**: ein Screen zur Zeit; Tab-Leiste mit Heute, Zeiten, Plan,
Abwesenheit, Mehr. Zeiten hat mit dem Modul Arbeitszeit einen festen Platz; fehlt der Dienstplan,
rückt Projekte nach. Höchstens fünf Einträge.
„Heute“ zeigt den Stempelknopf, die laufende Zeit, Soll und Ist des Tages und den nächsten Befund.
Inhaber und Planer sehen darunter „Zu tun“ (Befunde mit Norm) und „Heute im Betrieb“, nach Namen, ohne
Rangfolge und Kennzahlen je Person.
Berührungsziele mindestens 44 px. In der Liste der Buchungen steht gestempelte Zeit ohne Buchung als
Zeile in `--muted-foreground` mit dem umrandeten Knopf „Buchen“: ein Angebot, kein Befund, also ohne
Farbe und Icon.
Die Reiter einer Seite stehen in einer Zeile und scrollen waagrecht; an jeder Seite der Zeile, auf
der Reiter verborgen sind, liegt ein Pfeil, der weiterblättert.

Mit dem Modul Projektzeit steht am Handy unter den Stempelknöpfen die Stoppuhr als umrandete Zeile:
was läuft mit Zeit, „Stoppen“ und „Wechseln“ (öffnet Auftrag und Tätigkeit als Dialog), sonst „Zuletzt
gebucht“ mit „Starten“ und „Auftrag wählen“, alle Knöpfe umrandet. Die Stempelungen sind dann
eingeklappt (`details` mit Anzahl), Befunde und Änderungen nie.

Ohne das Modul Arbeitszeit (Solo) hat die Stoppuhr auf Heute die volle Breite. Unter dem Formular steht
„Diese Woche“ mit der Summe in Mono und sieben umrandeten Knöpfen (Wochentag, Datum, gebuchte Zeit), am
Handy in zwei Reihen, damit jeder 44 px breit bleibt; der gewählte Tag hat den Rand in `--foreground` auf
`--accent` und `aria-pressed`, darunter stehen seine Buchungen.

**Laufende Stoppuhr** auf jeder Seite außer Heute, nur solange eine Buchung läuft: am Desktop als
Karte unten in der Seitenleiste, am Handy als eine Zeile über der Tab-Leiste, die den Inhalt nicht
verdeckt. Punkt und Name des Auftrags (Link zu Heute), die Zeit in Mono ohne Ansage für Screenreader,
„Stoppen“ umrandet. Nach dem Stoppen steht dort fünf Sekunden, was gebucht ist.

**Terminal (Tablet quer, 1280 × 800)**: links die Uhr und „Karte auflegen oder PIN eingeben“, rechts
das Ziffernfeld; nach dem Erkennen Name, Kommen oder Gehen, Saldo des Tages und der nächste Befund,
nach 5 Sekunden zurück. Keine Navigation, kein Zugriff auf andere Daten. Berührungsziele mindestens
64 px.

**Einrichtung** (ohne Seitenleiste, auf `--muted`): Kopf „Soll einrichten“, die Schritte als
nummerierte Pillen (`aria-current="step"`), der Schritt in einer Karte, daneben „Gut zu wissen“ mit
den Hinweisen zu den Modulen, unten „Schritt n von N“, Zurück und Weiter. Bewusst anders als im
Mockup: kein Feld „Branche“ (die Branche nach § 5 Abs. 2 ArbZG steht unter Einstellungen), der erste Standort kommt im Schritt
Standorte statt im ersten Schritt (ein Freelancer hat keinen), und ohne Beschäftigte entfallen die
drei übrigen Fragen und alle weiteren Schritte. Anmelden, Konto anlegen und Einladung annehmen
stehen in derselben Art als eine Karte.

**Dienstplan**: Wochenraster, Personen als Zeilen, Tage als Spalten; Schichten als Blöcke mit
Uhrzeit und Rolle; ein Befund erscheint am Block als Icon mit Text im Tooltip und in einer Liste
unter dem Plan. Darunter steht der Bedarf der Woche je Rolle mit „gedeckt“ oder „fehlt n“. Über dem Raster
liegen die Vorlagen zum Ziehen; jeder Block hat einen Griff, der ihn mit der Tastatur aufnimmt
(Enter, Pfeile, Enter, Esc), und jede Zelle ein „+“, das erst bei Hover oder Fokus erscheint. Am
Handy ein Tag zur Zeit: die sieben Tage als Knöpfe, darunter die Schichten des Tages als Liste.
Ein Feiertag steht als Name im Kopf des Tages (im Monat in der Zelle), umbrochen statt gekürzt, und tönt in der
Woche die Spalte wie ein Wochenende.
Bewusst anders als im Mockup: der Wochenend-Kopf und die Bezeichnung im Block stehen auf
`--muted` beziehungsweise in `--foreground`, weil `--muted-foreground` auf `--accent` keine 4,5:1
erreicht. „Veröffentlichen“ ist die Hauptaktion im Kopf, nur für Inhaber und Planer und nur, solange die Woche einen Entwurf hat; daneben öffnet „Kalender“ für alle den Dialog mit dem eigenen Kalender-Link. Ein Block mit Befund behält `--accent` und
bekommt nur den Rand in `--danger` oder `--warning`; die Minijob-Grenze erscheint erst, wenn sie
überschritten ist (R-32), nicht als Stand „551 € von 603 €“ (keine Summen je Person, BetrVG § 87);
der Inhaber trägt im Kopf des Plans unter „Angaben zur Prüfung“ ein, was die Regeln von einer
Person brauchen.

**Zeiten** (Woche ohne Screen im Mockup, gebaut wie der Monatsabschluss): oben der Wechsler „Tag |
Woche | Monatsabschluss“, der Person und Tag mitnimmt; beide stehen in der Adresse. Die Woche zeigt
Montag bis Sonntag als Tabelle mit Beginn, Ende, Pause, Ist, Soll und Hinweis (Feiertag als Badge,
Abwesenheit, „Geändert“, Befund), die Gutschrift einer Abwesenheit als Nebentext unter dem Ist,
darunter die Summen wie im Monat. Am Handy fehlen Beginn, Ende und Pause. Ein Tag der Woche und der
Monatstabelle öffnet ihn unter Zeiten.

**Monatsabschluss**: Kopf mit dem Stand (bestätigt, abgeschlossen), „Stundenzettel (PDF)“ und der
Hauptaktion, für die Person „Monat bestätigen“, für den Inhaber „Monat abschließen“; darunter die
Summen, die Tabelle der Tage mit Beginn, Ende, Pause, Dauer, Soll, Saldo und Hinweis, Feiertag und
Gutschrift wie in der Woche, Änderungen von Hand markiert, und der Prüfwert. Bewusst anders als im
Mockup: Inhaber und Planer öffnen mit „Alle Personen“ die Liste des Monats (kein Screen im Mockup): eine
Tabelle nach Namen, nie nach einer Zahl sortierbar, mit dem Stand als Badges und dem Saldo; am Handy steht
der Stand unter dem Namen. Ein Kästchen steht nur an Monaten, die sich gesammelt abschließen lassen, nichts
ist vorausgewählt; „Alle unauffälligen“ und die Hauptaktion mit der Anzahl bleiben beim Scrollen oben stehen.
Die Rückfrage zeigt den Fortschritt, danach nennt die Seite die offenen Personen mit Grund. Ebenfalls anders:
die Tabelle zeigt nur Tage mit Arbeit, Feiertag, Abwesenheit, geplanter Schicht, Befund oder
Änderung statt einer zugeklappten Zeile, und am Handy fehlen die Spalten Pause, Soll und Saldo. Die **Prüfseite**
steht wie Anmelden als eine Karte ohne Seitenleiste.

**Projekte** (kein Screen im Mockup): Reiter Aufträge, Kunden, Tätigkeiten, Sätze, Auswertung,
Nachweise und Haben; Kunden, Sätze und Haben nur für Inhaber und Planer. Je Reiter oben ein umrandetes Formular zum Anlegen (am Desktop die
Felder nebeneinander, am Handy untereinander), darunter die Tabelle; Archivieren, Zurückholen und
Entfernen als Icon-Knöpfe am Ende der Zeile, „archiviert“ als Badge. Die festen internen Tätigkeiten
tragen das Badge „intern“ und am Ende der Zeile nur den Icon-Knopf zum Aus- und Einblenden;
ausgeblendet dazu das Badge „ausgeblendet“. Der Reiter **Auswertung** (für alle, die buchen) zeigt
oben den Monat mit zurück und vor wie in der Auslastung, darunter die Summen groß in Mono, eine Karte mit einem Balken je Tag oder
Woche (uPlot, abrechenbar in `--primary` am Fuß, intern in `--muted-foreground` darüber) samt Legende
und den Werten in einem `details`, mit
eingeschalteter Auswertung je Person eine Tabelle je Person, dann die Filter in einem `details`
„Filter“, am Desktop offen mit Von, Bis und den nativen Auswahlen in einer Reihe, am Handy
zugeklappt und untereinander, dann CSV und Stundenzettel als umrandete Links und, wenn ein Filter
gesetzt ist, „Filter zurücksetzen“ als Ghost-Knopf; darunter je Kunde eine Überschrift mit Stunden und Betrag rechts und je
Auftrag eine zugeklappte Zeile (`details`, mindestens 44 px hoch, Pfeil vor dem Namen, Hover in
`accent`) mit Name und Summen, aufgeklappt die
Tabelle der Buchungen: Tag mit Zeit und Person, Tätigkeit mit Stand als Badge (offen `warning`, im
Nachweis neutral, abgerechnet `success`) und Notiz, Dauer, Betrag. Gibt es nur einen Auftrag, ist er
aufgeklappt. Zeiten, Dauern und Beträge stehen in `dir="ltr"`. Der Name eines Auftrags unter
Aufträge ist ein Link dorthin, dezent unterstrichen.

Der Ring über den Reitern zeigt den Anteil aller Stundenbudgets, über
100 % voll und mit der echten Zahl, in `--warning`, solange ein Auftrag warnt, und in `--danger`, wenn die
Stunden zusammen aufgebraucht sind.

**Auswertungen** (kein Screen im Mockup): oben die Auslastung, darunter der DATEV-Export. Die
Auslastung zeigt den Monat (zurück und vor wie im Monatsabschluss, zuerst der Vormonat), groß die
anwesende Zeit und den Anteil abrechenbar, darunter einen Balken aus abrechenbar (`--primary`),
intern (`--muted-foreground`) und ohne Buchung (`--border`) mit 2 px Abstand, Breiten in ganzen
Minuten, und eine Legende mit den Zeiten: Der Balken ist `aria-hidden`, die Zahlen stehen als Text
daneben, keine Farbe allein. Darunter der Schalter „Auswertung je Person“ und, wenn er an ist, die
Tabelle je Person (am Handy ohne Intern und Ohne Buchung). Ist die Auswertung je Person an, steht
unter dem Titel jeder Seite eine ruhige Zeile mit Auge-Icon, Zeitpunkt und Norm. Ohne Modul Arbeitszeit
steht statt der Auslastung **Gebuchte Stunden** in derselben Form, nur mit den eigenen Zahlen: zuerst der
laufende Monat, groß die gebuchte Zeit und der Anteil abrechenbar, der Balken aus abrechenbar und intern,
kein Schalter.

**Umzug** (kein Screen im Mockup, nur Inhaber, erreichbar unter Einstellungen): in der Seite mit
Seitenleiste die Schritte als nummerierte Pillen wie in der Einrichtung (Werkzeug, Datei, Zuordnung,
Vorschau, Übernahme), der Schritt in einer Karte mit „Schritt n von 5“, Zurück und Weiter; Weiter
erst, wenn die Datei gelesen ist. Eine Zeile, die Soll nicht lesen kann, steht mit Nummer und Grund
in `--danger`. Die Zuordnung ist eine Liste aus Wert der Datei (mit der Zahl der Datensätze als
Nebentext) und einer Auswahl daneben, am Handy untereinander. Die Vorschau zeigt die Befunde wie
überall mit Badge, Person, Tagen und Norm. Im letzten Schritt ist „Probelauf“ umrandet und
„Übernehmen“ die Hauptaktion, die erst nach einem Probelauf erscheint; jede Änderung der Zuordnung
verwirft den Probelauf. Darunter die bisherigen Importe mit der Originaldatei als Link.

## Komponenten

Eigene Komponenten in `packages/ui`, ohne Bibliothek, auf nativen Elementen, wie in Kennwort:

| Komponente | Grundlage | Hinweise |
| --- | --- | --- |
| Button | `<button>` | Varianten `primary`, `outline`, `ghost`, `icon`; Icon-Knöpfe immer mit `aria-label` |
| Stempelknopf | `<button>` | groß, zeigt den nächsten Schritt („Kommen“, „Pause beenden“), Zustand per `aria-pressed` |
| Eingabe | `<input>` mit `<label>` | Uhrzeit und Dauer mit eigener Eingabe (`7:30`, `90 min`) |
| Datumsfeld | `<input>` + Popover | Platzhalter und Tippen in der Form der Sprache (`TT.MM.JJJJ`), auch ohne Trennzeichen; `24.12.2026` und `2026-12-24` gehen in jeder Sprache; der Wert ist `JJJJ-MM-TT`; die Meldung des Browsers nennt die Form oder den ersten und letzten erlaubten Tag (Texte über `rahmen/datePicker.tsx`) |
| Dialog | `<dialog>` mit `showModal()` | Fokusfalle und Esc vom Browser |
| Menü, Popover, Tooltip | Popover-API, CSS Anchor Positioning | Tastatur selbst: Pfeile, Home/End, Esc |
| Combobox | `<input>` + Popover | Rolle `combobox`, `aria-activedescendant`; für freien Text mit Vorschlägen `ComboboxEingabe`: ohne Treffer bleibt die Liste zu |
| Toast | eigener Bereich mit `aria-live="polite"` | |
| Befund | Icon + Text + Norm | Schwere als Farbe und Wort („Hinweis“, „Verstoß“) |
| Ziffernfeld | Raster aus Buttons | für PIN am Terminal, mit Tastatur bedienbar |

## Texte

- Du-Form, kurz, ohne Fachwörter: „Kommen“, „Gehen“, „Pause“, „Monat bestätigen“, „Urlaub
  beantragen“.
- Normen stehen hinter dem Befund, in jeder Sprache auf Deutsch („§ 4 ArbZG“).
- Jeder Text in jeder Datei unter `messages/`; Datum, Uhrzeit und Zahlen über `Intl`; Arabisch von
  rechts nach links, das Layout spiegelt sich, Uhrzeiten und Zahlen nicht.

## Testdaten

„Weber Haustechnik“ (SHK, Hamburg: Jonas Weber, Inhaber; Anna, Büro; Sandra und Max, Monteure;
Leon, Azubi, 17) und „Café Elbblick“ (Hamburg: Mia, Inhaberin; Tom, Lea und Yusuf im Schichtdienst;
Olena und Piotr im Minijob). Adressen unter `.test`.
