# Bereitschaftsdienst und Rufbereitschaft

Interna zu [Bereitschaftsdienst und Rufbereitschaft](../bereitschaft.md); nicht Teil der Website.

## Für Entwickler

In `packages/arbeitszeit` (`src/pruefung-bereitschaft/`):

| Funktion | Ergebnis |
| --- | --- |
| `bereitschaftstage(tage, { bereitschaftsdienste?, rufdienste?, einsaetze? })` | die Arbeitstage (`BereitschaftsTag[]`, Form `PruefTag`) oder `{ ok: false, grund: "ungueltig" }` |
| `bereitschaftBefunde(tage, optionen)` | R-02 bis R-05 mit R-11 und R-12: `{ befunde, nichtHinterlegt }` |

- Eingaben sind Spannen in UTC-Millisekunden (`{ beginn, ende }`), ein Rufdienst mit
  `reaktionMinuten`. Beginne zählen ab der angefangenen Minute, Enden bis zur nächsten vollen.
  `tage` sind Arbeitstage aus [Stempelungen](../arbeitstag.md) in der
  Form `PruefTag`; auch Tage von `bereitschaftstage` selbst gehen wieder hinein.
- Jede Schicht trägt `bereitschaft` (die Stücke Bereitschaftsdienst und Rufbereitschaft, die ganz
  zählt), `bereitschaftsdienst` (davon nur Bereitschaftsdienst und Arbeitsbereitschaft, die einzigen,
  die § 7 Abs. 1 Nr. 1 Buchst. a öffnen) und `einsaetze` (die Blöcke, die nur Einsatz sind), jeder
  Tag `arbeitsMinuten`, `bereitschaftsMinuten`, `bereitschaftsdienstMinuten` und `einsatzMinuten`. Die
  Tage gehen unverändert in jede andere Prüfung der Phase 2, etwa `nachtSonntagBefunde`.
- `optionen` sind die von `arbzgBefunde` und `tarif?: { fundstelle }`.
- `ruhezeit` (R-05) liest `einsaetze` an einer Schicht: Das Ende eines Einsatzes beginnt eine
  Ruhezeit, sein Beginn beendet keine. Ohne `einsaetze` misst sie wie bisher.
- Die Grenzwerte stehen je Regelversion in `BEREITSCHAFT_GRENZEN`.
