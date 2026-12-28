# DATEV-Lohnexport: Interna

Format, Schnittstelle und Quellen des [DATEV-Lohnexports](../datev.md).

Die API dazu (Rolle Inhaber oder Lohnbüro, Modul Arbeitszeit eingeschaltet):

| Aufruf | Was |
| --- | --- |
| `GET /api/v1/arbeitszeit/datev` | Zuordnung, Posten und Personen mit Personalnummer |
| `PUT /api/v1/arbeitszeit/datev` | Zuordnung setzen; eine Personalnummer `null` entfernt sie |
| `GET /api/v1/arbeitszeit/datev/export?monat=JJJJ-MM&ziel=lodas` | die Datei (`ziel=lug` für Lohn und Gehalt) oder 409 mit `fehlend`; die Kopfzeilen (unten) nennen, was fehlt |

**Kopfzeilen des Exports**{ #kopfzeilen-des-exports }:

| Kopf | Nennt |
| --- | --- |
| `X-Soll-Ohne-Modell` | wer ohne Modell fehlt |
| `X-Soll-Ohne-Auszahlung` | wessen Auszahlung nicht in der Datei steht |
| `X-Soll-Ohne-Abwesenheit` | wessen Abwesenheiten an welchen Tagen fehlen (`name`, `zeitraeume` mit `von` und `bis`) |
| `X-Soll-Krank-Korrigiert` | korrigierte Kranktage, ebenso mit `name` und `zeitraeume` |

## LODAS

```text
[Allgemein]
Ziel=LODAS
Version_SST=1.0
BeraterNr=1234567
MandantenNr=10001
Feldtrennzeichen=;
Zahlenkomma=,
Datumsformat=TT.MM.JJJJ

[Satzbeschreibung]
1;u_lod_bwd_buchung_standard;abrechnung_zeitraum#bwd;pnr#bwd;la_eigene#bwd;bs_nr#bwd;bs_wert_butab#bwd;

[Bewegungsdaten]
1;01.12.2026;11;1000;1;24,00;
1;01.12.2026;11;1310;2;64,00;
```

Jede Zeile der Bewegungsdaten bucht in die Erfassungstabelle „Standard“ des Abrechnungsmonats
(`u_lod_bwd_buchung_standard`, nicht in die Nachberechnung): Abrechnungsmonat (sein erster Tag),
Personalnummer, Lohnart, Bearbeitungsschlüssel (`1` Stunden, `2` Betrag) und Wert. Import in LODAS
unter Datenübernahme → ASCII-Daten importieren, mit Prüflauf.

## Lohn und Gehalt

Elf Felder je Zeile, ohne Kopf: Personalnummer, Kalendertag, Ausfallschlüssel, Lohnartennummer,
Stundenanzahl, Tagesanzahl, Wert, abweichender Faktor, abweichende Lohnveränderung,
Kostenstellennummer, Kostenträger. Soll füllt Personalnummer, Lohnart und Stunden oder Wert:

```text
11;;;1000;24,00;;;;;;
11;;;1310;;;64,00;;;;
```

Die Satzbeschreibung legt das Lohnbüro einmal im ASCII-Import-Assistenten an: Trennzeichen
Strichpunkt, Satztrenner Zeilenende, Zahlenkomma, die elf Felder in dieser Reihenfolge.

## Quellen

Die Feldregeln stehen mit ihrer Quelle im Code (`packages/export/src/datev/`). Erreichbar waren beim
Bau (November 2026):

- **developer.datev.de**, über die Inhalte des Portals: „Lohnimportdatenservice“, „Interface
  requirements“ und „Interface requirements ASCII-Format“ (hr:imports 2.0.0, Fassung 1.1 vom
  16.04.2025).
    - Sie beschreiben den Weg der Dateien und verlangen einen Testimport in der DATEV-Anwendung; für Lohn und Gehalt
      gilt der Aufbau der `Standard.ini`. Die Felder selbst verweisen dort auf das Schnittstellenhandbuch im DATEV
      Help-Center.
- **Nicht erreichbar** aus der Bauumgebung: das DATEV Help-Center (apps.datev.de, unter anderem
  Dok.-Nr. 0906285, 1080789 und 9226266) und die DATEV-Community.

Deshalb folgt das Format öffentlichen Dateien, die LODAS und Lohn und Gehalt einlesen:

- JeffreyL26/admin, `docs/datev-lohnexport.md` und `payrollExport/lodas.ts` (nennt das
  Schnittstellenhandbuch LODAS, Fach 3 und 4): Kopf, Tabelle, Feldnamen, Bearbeitungsschlüssel,
  Zeichensatz, CR LF, die elf Felder für Lohn und Gehalt, die Formen der Nummern;
- spaeth/docassemble-onboarding, `templates/lodas.txt`: Tabelle, Feldnamen, Bearbeitungsschlüssel 1
  und 2, Strichpunkt am Satzende;
- huskycare/odoo_german_wage_supplements, `hr_attendance_export.py`: Kopf und Tabelle;
- replikativ/kontor, `payroll_de_datev/emit.clj`: CR LF, Feldtrennzeichen.

Ein Testimport bei einer Steuerberatung steht noch aus; bis dahin ist der Export gegen diese Quellen
gebaut, nicht gegen das Handbuch selbst.

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**datev, Nur abgeschlossene Monate**

- Der Inhaber kann das Modell über die API mit einem früheren `gueltigAb` nachtragen. Monat abgeschlossen:

**datev, Was in der Datei steht**

- 487 Minuten sind 8,1166… Stunden, in der Datei 8,12.
