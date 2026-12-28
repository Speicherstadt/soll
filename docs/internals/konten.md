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
