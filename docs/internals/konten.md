# Soll, Ist und Konten

Interna zu [Soll, Ist und Konten](../konten.md); nicht Teil der Website.

## Für Entwickler

Alle Funktionen sind rein und liegen in `packages/arbeitszeit`:

| Funktion | Gibt |
| --- | --- |
| `tagesSoll(tag, grundlagen, abwesenheiten)` | Soll, Feiertag, Ausfall, Gutschrift, Urlaub und R-24 eines Tages |
| `monatsstand(monat, eingaben)` | Soll, Ist, Saldo, Urlaubstage und offene Tage eines Monats |
| `sollquelleAm(quellen, tag)`, `planMinutenJeTag(schichten)`, `planSoll(tage, quellen, schichten)` | Sollquelle am Tag und geplante Sollminuten je Tag aus veröffentlichten Schichten |
| `ueberstundenkonto(abschluesse, anpassungen, bis)` | Saldo, Verlauf je Monat und Lücken |
| `urlaubsanspruch(eingaben)` | Jahresurlaub mit Art (voll, Teilurlaub a, b, c), Zwölfteln, Zusatzurlaub, Kürzung und Befunden |
| `urlaubskonto(eingaben)` | Urlaub je Jahr mit genommen, verfallen, Rest, Verfallstag und Befunden zum Verfall |
| `urlaubAbStichtag(eingaben, stichtag)` | die Eingaben des Urlaubskontos ab einem Stichtag mit dem Resturlaub an diesem Tag (R-34) |
| `kinderkrankZaehlen(jahr, tage, alleinerziehend)` | Tage je Kind und zusammen mit Befunden |
| `urlaubGenommen(tage)`, `kindKrankTage(tage)` | die Eingaben der Konten aus den Tagen eines Monats |

Jede Funktion gibt einen Fehler als Wert zurück (`ungueltig`, `nicht_hinterlegt`), nie eine
Ausnahme.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**konten, Soll und Ist eines Monats**

- Mai 2026 (1.5., 14.5., 25.5. Feiertage), jeden Arbeitstag 8:00 · 144:00 · 144:00 · 0:00
- November 2026, Urlaub 9. bis 13.11., sonst 8:00 · 168:00 · 128:00 + 40:00 · 0:00
- November 2026, Überstundenabbau am 6.11., sonst 8:00 · 168:00 · 160:00 · −8:00

**konten, Urlaub**

- 24 Werktage bei sechs Arbeitstagen, umgerechnet `24 × Arbeitstage je Woche ÷ 6` (§ 3 Abs.

**konten, Salden zum Stichtag**

- Stichtag 1.10.2026, Resturlaub 8,5 Tage, Urlaub am 10.9.2026 schon in Soll · Rest 8,5 Tage
- Einmal je Person: ein zweiter Startsaldo wird abgelehnt (`409 vorhanden`); ebenso Resturlaub zum Stichtag neben dem früheren „Resturlaub vor Soll“
- (`urlaub_start`, je Jahr, das die API für vorhandene Einträge weiter kennt).
- Nur in einem offenen Monat: ein Stichtag in einem abgeschlossenen Monat oder nach einem abgeschlossenen Monat der Person wird abgelehnt (`409 widerspruch`).
