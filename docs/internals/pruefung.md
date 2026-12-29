# Prüfung nach §§ 3 bis 5 ArbZG

Interna zu [Prüfung nach §§ 3 bis 5 ArbZG](../pruefung.md); nicht Teil der Website.

## Für Entwickler

In `packages/arbeitszeit` (`src/pruefung/`) nimmt jede Regel die Arbeitstage einer Person
(`PruefTag[]`, die Form von `Arbeitstag` aus den Stempelungen oder von geplanten Schichten) und gibt
`{ befunde, nichtHinterlegt }` zurück:

| Funktion | Regel | Weitere Parameter |
| --- | --- | --- |
| `hoechstarbeitszeit(tage)` | R-02 | – |
| `ausgleichszeitraum(tage, { jetzt, feiertage, neutral, zeitraum?, beginn? })` | R-03 | Feiertage am Standort und neutrale Tage als Mengen von Tagen |
| `ruhepausen(tage)` | R-04 | – |
| `ruhezeit(tage, { jetzt, branche?, ausgleich? })` | R-05 | – |
| `arbzgBefunde(tage, optionen)` | R-02 bis R-05 | alle oben |

`jetzt` entscheidet, ob ein Zeitraum schon beendet ist und wie lange die Ruhezeit seit dem letzten
„Gehen“ dauert. Eine Schicht kann Blöcke als Einsätze der Rufbereitschaft markieren
(`einsaetze`): Deren Ende beginnt eine Ruhezeit, ihr Beginn beendet keine. Die Grenzwerte stehen je Regelversion in `ARBZG_GRENZEN`. Die Prüfungen für Nacht,
Sonn- und Feiertage und für den Dienstplan bauen auf denselben Formen auf.
