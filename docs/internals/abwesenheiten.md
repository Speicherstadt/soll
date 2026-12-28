# Abwesenheiten

Interna zu [Abwesenheiten](../abwesenheiten.md); nicht Teil der Website.

## Für Entwickler

| API (unter `/api/v1/arbeitszeit/abwesenheiten`) | Was |
| --- | --- |
| `GET /?nutzerId&jahr` | Abwesenheiten eines Jahres (im laufenden Jahr auch die späteren), Resturlaub, Kinderkrankentage, Fristen, Rechte des Aufrufers |
| `GET /offen` | Anträge zur Entscheidung (Inhaber, Planer) und Erinnerungen an die eAU (Inhaber, Lohnbüro) |
| `GET /team?von&bis&standortId` | Feiertage des Standorts (ohne `standortId` des ersten Standorts oder des Bundeslands), genehmigte Abwesenheiten aller, höchstens 62 Tage, jede als „abwesend“, ein offenes Ende als heute, `bis` höchstens bis zum Ende des Zeitraums, `stornierbar` nur für Inhaber und Planer (Planer: selbst freigegebener Urlaub) |
| `POST /antrag` | Antrag: `art`, `von`, `bis`, `ersterHalb`, `letzterHalb` |
| `POST /krank` | Krankmeldung ab heute: `art` (`krank`, `kind_krank`), `bis` (oder `null`), `kind` |
| `POST /:id/freigeben`, `/ablehnen`, `/zurueckziehen`, `/stornieren` | Entscheidungen, Ablehnen und Stornieren mit `grund` |
| `POST /:id/bescheinigung` | `bescheinigung`: `eau`, `papier` oder `null` |
| `POST /:id/beenden` | `bis`: der letzte Krankheitstag |
| `PUT /einstellungen` | `bescheinigungAbTag`: 1 bis 4 (nur Inhaber) |

| API (unter `/api/v1/arbeitszeit/konten`) | Was |
| --- | --- |
| `GET /?nutzerId` | Resturlaub (`urlaub`) mit Jahren und Verfall oder, ohne Wert, dem Grund (`grund`) und was am Arbeitszeitmodell fehlt (`fehlt`: `art` `modell`, `modell_ab` oder `arbeitstage`, dazu `beginn` und `ab`), Überstunden (`ueberstunden`), Hinweise und Anpassungen; die eigenen oder mit `zeiten:alle` die einer Person |
| `POST /:nutzerId/hinweise` | `tag` des Hinweises auf Verfall (nur Inhaber, `konten:pflegen`); 422 in der Zukunft, vor dem Eintritt oder vor dem Beginn des Kontos, 409 zweimal am selben Tag |
| `POST /:nutzerId/anpassungen` | `art` (`startsaldo`, `auszahlung`, `korrektur` mit `monat` und `minuten`; `urlaub_stichtag` mit `monat` und `halbtage`, [Salden zum Stichtag](../konten.md#salden-zum-stichtag); `urlaub_start`, `urlaub_korrektur` mit `jahr` und `halbtage`) und `grund` (nur Inhaber); 409 für einen zweiten Beginn oder einen Stichtag in oder nach einem abgeschlossenen Monat, 409, wenn Auszahlungen eines Monats zusammen unter null fielen, 409 für Resturlaub vor Soll aus einem Jahr nach dem ersten Hinweis, 422 für einen Monat oder ein Jahr außerhalb des Kontos |

| Funktion in `packages/arbeitszeit` | Was |
| --- | --- |
| `tageDesZeitraums(zeitraum, offenBis)` | ein Zeitraum als Tage für `tagesSoll`, halbe Tage am Anfang und Ende |
| `ueberschneiden`, `ueberschneidungErlaubt` | Überschneidung zweier Zeiträume; erlaubt ist nur Krankheit im Urlaub |
| `bescheinigungFaellig`, `bescheinigungPruefen` | R-27: Fälligkeit, Stand, Erinnerung an die eAU, Befund |
| `sichtbareArt(art, gesundheitSehen)` | ohne Recht jede Art als „abwesend“ |
| `urlaubskonto`, `verfallHinweis` | R-23: Resturlaub je Jahr mit Verfall; was ein Hinweis an seinem Tag nennt |
| `ueberstundenkonto` | Überstunden aus den Abschlüssen und den Anpassungen |
| `feiertageZwischen(standort, von, bis)` | die Feiertage eines Standorts im Zeitraum |

Der Dienstplan liefert über sein `index.ts` eine `Schichtquelle`
(`schichtquelle` in `apps/server/src/modules/dienstplan/abwesenheit.ts`, der Typ in
`apps/server/src/modules/arbeitszeit/abwesenheiten/plan.ts`): Sie gibt die Schichten einer Person
in einem Zeitraum, auf Wunsch mit Entwurf, für den Antrag und die offenen Schichten einer
Krankmeldung; bei abgeschaltetem Modul keine.
Umgekehrt liest der Plan mit `abwesenheitenIn` die genehmigten Abwesenheiten eines Tags und zeigt
jede nur als „abwesend“, wie der Teamkalender.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**abwesenheiten, Konten**

- Unter Zeiten gilt ein Modell ab heute, rückwirkend geht es nur über die API (`PUT /api/v1/arbeitszeit/personen/:nutzerId/modell` mit `gueltigAb`).
