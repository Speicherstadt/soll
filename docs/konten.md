---
title: "Überstundenkonto und Urlaub berechnen"
description: >-
  Wie Soll Soll und Ist, Überstunden, Urlaub mit Verfall und Zusatzurlaub und Kinderkrankentage rechnet, in
  ganzen Minuten und halben Tagen.
---

# Soll, Ist und Konten

Hier liest du, wie Soll rechnet, was du arbeiten musst (**Soll**), was du geleistet hast (**Ist**) und was dir zusteht:
Überstunden und Urlaub. Gerechnet wird in ganzen Minuten und halben Urlaubstagen.

Direkt zu: [Soll eines Tages](#soll-eines-tages) · [Abwesenheiten](#abwesenheiten) · [Überstunden](#uberstundenkonto) ·
[Urlaub](#urlaub) · [Verfall](#ubertragung-und-verfall) · [Salden beim Umstieg](#salden-zum-stichtag) ·
[Kinderkrankentage](#kinderkrankentage)

Die Konten werden nicht gespeichert, sondern jedes Mal neu aus den Monatsabschlüssen und den Anpassungen des Inhabers
berechnet.
Die Regeln mit Testfällen stehen im [Regelwerk](regeln.md#r-33-soll-ist-und-uberstundenkonto) (R-23 bis R-28, R-33).

## Soll eines Tages

Das Soll sind die Minuten deines Arbeitszeitmodells für den Wochentag, oder die veröffentlichten Schichten, wenn
[Soll aus dem Plan](dienstplan.md#soll-aus-dem-plan) an ist. Wechselt das Modell mitten im Monat, zählt jeder Tag mit
seinem.

| Tag | Soll |
| --- | --- |
| Arbeitstag im Modell | Minuten des Modells |
| Soll aus dem Plan | Summe der veröffentlichten Schichten (auch an Feiertagen; ohne Schicht 0) |
| Feiertag am Standort (Modell) | 0, die ausgefallenen Minuten werden genannt (§ 2 Abs. 1 EntgFG) |
| Feiertag an freiem Tag | 0, nichts fällt aus |
| vor Eintritt, nach Austritt, volle Elternzeit | 0 |
| ohne Modell (und ohne Plan) | „nicht hinterlegt“ |

Feiertage kommen aus dem [Kalender](feiertage.md) des Standorts. Ohne Kalender für das Jahr ist ein Tag mit Minuten
„nicht hinterlegt“.

## Abwesenheiten

Eine genehmigte Abwesenheit lässt das Soll stehen und wird dem Ist gutgeschrieben. So siehst du getrennt, was gearbeitet
und was gutgeschrieben ist.

Anträge: [Abwesenheiten](abwesenheiten.md). Ganze Tage Urlaub, Krankheit, Kind krank oder
Sonderurlaub zählen im Ausgleichszeitraum neutral (R-03).

| Abwesenheit | Gutschrift | Grundlage |
| --- | --- | --- |
| Urlaub | Soll des Tages; Urlaubstag nur bei Soll | §§ 1, 3 Abs. 2 BUrlG |
| Krankheit | Soll des Tages | §§ 3, 4 Abs. 1 EntgFG |
| Kind krank | Soll des Tages (unbezahlt, entschuldigt) | § 45 Abs. 3 SGB V |
| Sonderurlaub | Soll des Tages | § 616 BGB |
| Überstundenabbau | nichts, das Konto zahlt | § 611a Abs. 1 BGB |

- **Halber Tag:** halbes Soll, auf die Minute aufgerundet (7:15 → 3:38). Zwei halbe Tage nie mehr als das Soll.
- **Krank im Urlaub** (R-24, § 9 BUrlG): Mit Bescheinigung ein Krankheitstag statt Urlaub, ohne bleibt es Urlaub und der
  Monat meldet „Bescheinigung fehlt“ mit allen Tagen.

## Soll und Ist eines Monats

Das Ist sind alle beendeten Schichten der [Arbeitstage](arbeitstag.md) im Monat plus Gutschriften. **Saldo = Ist − Soll.**
Mit dem Abschluss geht er ins Überstundenkonto.

| Beispiel (Hamburg, Mo–Fr 8:00) | Soll | Ist | Saldo |
| --- | --- | --- | --- |
| Nov. 2026, jeden Arbeitstag 8:00 | 168:00 | 168:00 | 0:00 |
| Nov. 2026, jeden Arbeitstag 9:00 | 168:00 | 189:00 | +21:00 |
| Mai 2026 (Feiertage 1., 14., 25.), 8:00 | 144:00 | 144:00 | 0:00 |
| Nov. 2026, Urlaub 9.–13., sonst 8:00 | 168:00 | 128:00 + 40:00 | 0:00 |
| Nov. 2026, Überstundenabbau 6., sonst 8:00 | 168:00 | 160:00 | −8:00 |

- **Offene Schicht:** zählt erst mit „Gehen“ und wird genannt (R-01).
- **Lücke:** Fehlt Modell oder Feiertagskalender an einem Tag (außer bei Plan-Soll), ist der ganze Monat „nicht
  hinterlegt“, mit den Tagen. Soll schätzt nichts.

## Überstundenkonto

Alle Salden abgeschlossener Monate plus die Anpassungen des Inhabers:

- **Startsaldo** („Überstunden zu Beginn“): der Stand beim Start mit Soll (höchstens einer, davor nichts).
- **Auszahlung:** wird abgezogen; mit Minus nimmt eine Auszahlung eine desselben Monats zurück.
- **Korrektur:** Plus oder Minus.

Beispiel: Start 10:00 zum 1.10.2026, Oktober +2:00, November −1:30, 5:00 ausgezahlt: 5:30. Fehlt ein Abschluss
dazwischen (ohne Startsaldo ab dem ersten abgeschlossenen Monat), nennt Soll die Lücke.

## Urlaub

So kommt der Anspruch eines Jahres zustande:

1. **Jahresurlaub** aus dem Arbeitszeitmodell (**Urlaubstage im Jahr**), mindestens der gesetzliche (R-23).
2. **Teilurlaub**, wenn du erst spät eintrittst oder früh gehst (§ 5 Abs. 1 BUrlG): ein Zwölftel je vollem Monat.
3. **Rundung** der Zwölftel (§ 5 Abs. 2 BUrlG): ab einem halben Tag auf einen ganzen; ein Modell mit 25,5 Tagen behält
   25,5.
4. **Modellwechsel:** Jedes Modell zählt mit seinen Tagen im Jahr.
5. **Zusatzurlaub** bei Schwerbehinderung (§ 208 SGB IX, R-25).
6. **Elternzeit:** Kürzung, wenn der Betrieb sie erklärt (§ 17 Abs. 1 BEEG, R-26).

### Mindesturlaub und Teilurlaub { #mindesturlaub }

- **Mindesturlaub:** 24 Werktage bei sechs Arbeitstagen, umgerechnet `24 × Arbeitstage ÷ 6` (§ 3 Abs. 1 BUrlG): 20 bei
  fünf, 16 bei vier. Weniger im Modell zählt nicht.
- **Minijob nach Plan** ohne feste Minuten: Urlaub „nicht hinterlegt“, auch mit Urlaubstagen.
- **Zwölftel** gibt es (§ 5 Abs. 1 BUrlG), wenn die Wartezeit von sechs Monaten (§ 4) im Jahr nicht vor dem 31.12. endet
  (Eintritt ab 1.7.).
- **Ebenso Zwölftel,** wenn jemand vor oder mit dem Ende der Wartezeit ausscheidet oder in der ersten Jahreshälfte.
- **Volle Monate** ab Eintritt: Eintritt 15.8. ergibt vier bis 14.12. Voller Urlaub erst nach sechs Monaten (BAG,
  17.11.2015, 9 AZR 179/15): Eintritt 1.7. gibt sechs Zwölftel. Ausscheiden im zweiten Halbjahr nach der Wartezeit gibt
  alles.

??? note "Rundung im Einzelnen"

    - Ab einem halben Tag wird aufgerundet (6,67 → 7, 2,5 → 3).
    - Kleinere Bruchteile bleiben geschuldet (BAG, 26.01.1989, 8 AZR 730/87), Soll macht daraus einen halben Tag
      (8,33 → 8,5).
    - Das gilt nur für Zwölftel beim Teilurlaub und beim anteiligen Zusatzurlaub (§ 208 Abs. 2 SGB IX). Sonst bleibt
      ein halber Tag (25,5 bleibt 25,5), nur ein Rest unter einem halben Tag wird auf den nächsten halben aufgerundet.

??? note "Modellwechsel, Zusatzurlaub und Elternzeit"

    - **Modellwechsel** (EuGH C-415/12, Brandes): Fünf Tage bis 30.6.2026, drei ab 1.7. ergibt
      20 × 181 ÷ 365 + 12 × 184 ÷ 365 = 15,97, also 16 Tage.
    - **Zusatzurlaub:** eine Arbeitswoche (5 bei fünf, 4 bei vier Tagen). Trägt der Betrieb weniger ein, gilt das Gesetz, mit
      Hinweis.
    - **Nur Teil des Jahres schwerbehindert:** ein Zwölftel je vollem Monat, für sich gerundet. Ein nahtlos verlängerter
      Bescheid zählt mit dem alten als ein Zeitraum (1.2.–15.4. und 16.4.–30.6. sind fünf Monate).
    - **Wechselnde Tage:** nur Tage mit Schwerbehinderung zählen (zwei bis 30.9.2026, fünf ab 1.10., behindert ab
      1.10.: 5 × 3 ÷ 12 = 1,25, also 1,5).
    - **Elternzeit:** um ein Zwölftel je vollem Monat kürzbar, nicht bei Teilzeit beim selben Betrieb. Soll schlägt nur
      vor. Über den Jahreswechsel zählt jedes Jahr seine Monate; der Zusatzurlaub wird nicht gekürzt.

## Übertragung und Verfall

Urlaub soll im Kalenderjahr genommen werden. Den Rest überträgt Soll bis 31. März (§ 7 Abs. 3 BUrlG), Teilurlaub nach
§ 5 Abs. 1 Buchst. a auf Verlangen bis 31. Dezember des Folgejahres (§ 7 Abs. 3 Satz 4). Genommener Urlaub zählt zuerst
gegen den ältesten.

Urlaub verfällt **nur nach rechtzeitigem Hinweis** (EuGH C-684/16; BAG, 19.02.2019, 9 AZR 423/16). Soll verlangt ihn drei
Monate vorher, siehe [Hinweis festhalten](abwesenheiten.md#hinweis-auf-verfall).

| Lage (3 Tage offen aus 2026) | Ergebnis |
| --- | --- |
| kein Hinweis, bis 31.12.2026 | „Hinweis auf Verfall fällig bis 31.12.2026“ |
| Hinweis am 1.10.2026 | „Verfall droht“ bis 31.3.2027, dann verfallen sie |
| Hinweis erst am 15.1.2027 | verfällt erst mit dem 31.3.2028 |
| kein Hinweis | ab 1.1.2027 „Hinweis fehlt“; verfällt nicht, verjährt nicht (BAG, 20.12.2022, 9 AZR 266/20) |

??? note "Vorgriff und Sonderfälle beim Hinweis"

    - **Vorgriff:** Nimmst du mehr als das Jahr hergibt, zählt der Rest gegen das Folgejahr. 22 Tage 2026 bei je 20: 2026
      genommen 20, 2027 genommen 2, offen 18, nur diese können verfallen.
    - **Folgejahr unbekannt:** Der Rest steht unter null (−2 Tage).
    - **Korrektur unter null** zählt ebenso gegen andere Jahre (−2 für 2025 bei 20 in 2026: 18 offen).
    - **Ein Hinweis** nennt allen an dem Tag offenen Urlaub und gilt für jedes Jahr ab seinem. Verfallen kann nur, was
      der letzte Hinweis mit diesem Verfallstag nannte und noch offen ist.
    - Danach Genommenes zählt ab. Kommt danach Urlaub dazu (Korrektur), bleibt er bis zum neuen Hinweis.
    - Kommt ein neuer Hinweis nach der Frist, nennt er den 31. März nach seinem Jahr.
    - Soll zeigt „Verfall droht“ je genanntem Teil und „Hinweis fällig“ für den Rest getrennt, mit Datum.

## Salden zum Stichtag

Beim Umstieg bringt der Betrieb je Person einen **Stichtag** (Monatserster) und die Salden mit
([Regel R-34](regeln.md#r-34-salden-zum-stichtag)).

1. Der Inhaber öffnet **Abwesenheiten**, wählt unter „Konten von“ die Person und tippt **Konto anpassen**.
2. Er wählt **Überstunden zu Beginn** bzw. **Resturlaub zum Stichtag**. Oder er [importiert](umzug-salden.md) beides.

- **Überstunden:** in Minuten, auch negativ. Monate davor zählen nicht.
- **Resturlaub:** alles am Stichtag Offene, in halben Tagen, nie negativ (§ 5 Abs. 3 BUrlG). Er ersetzt den Jahresurlaub
  des Jahres. Urlaub vor dem Stichtag zählt nicht mehr, das alte Programm hat ihn schon abgezogen. Ein Rest aus dem Vorjahr gilt mit als Urlaub des Stichtagsjahres und verfällt frühestens am 31. März des
  Folgejahres, nur nach Hinweis in Soll.
- **Nur einmal** je Person und **nie überschrieben**: Falsches korrigiert der Inhaber mit Grund.
- **Nur in offenem Monat:** nicht in oder nach einem abgeschlossenen. Resturlaub geht nicht mehr, sobald ein Hinweis auf
  Verfall erfasst ist.
- **Prüfwert:** Der Stichtagsmonat enthält die Salden (Stundenzettel „Startsaldo zum …“). Eine Bestätigung von vor dem Eintrag gilt nicht
  mehr; die Person bestätigt neu, mit dem Abschluss deckt der Prüfwert die Salden. Ältere Monate ändern sich nicht.
- **DATEV:** unberührt, ein Startsaldo ist kein Monatslohn.

| Beispiel (25 Urlaubstage) | Ergebnis |
| --- | --- |
| Stichtag 1.10.2026, Rest 8,5, Urlaub 10.9. schon erfasst | 8,5 |
| dazu 2 Tage im November | 6,5 |
| Stand 1.2.2027 | 33,5 (8,5 aus 2026, 25 aus 2027) |
| kein Hinweis bis 1.4.2027 | die 8,5 verfallen nicht |

## Kinderkrankentage

Soll zählt „Kind krank“ je Kind und Jahr gegen den Anspruch auf Krankengeld (§ 45 SGB V, R-28, ein
[Jahreswert](jahreswerte.md)):

| Jahr | je Kind (allein) | zusammen höchstens (allein) |
| --- | --- | --- |
| 2026 | 15 (30) | 35 (70) |
| 2027 | 10 (20) | 25 (50) |

Jeder Tag zählt, auch ein halber. Am letzten Tag des Anspruchs: „Anspruch erreicht“, danach „über dem Anspruch auf Krankengeld“. Der
Betrieb muss nicht ablehnen, aber das Krankengeld endet. Vom Kind wird nur eine Kennung gespeichert; ohne Jahreswert „nicht
hinterlegt“.
