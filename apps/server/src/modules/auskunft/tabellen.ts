/**
 * Where each table of the database stands in the Auskunft: the part that carries the person's rows,
 * or why it holds none of them. auskunft.test.ts fails for a table missing here, so a new table
 * comes with a decision about the Auskunft (Art. 15 DSGVO).
 */
export const ABDECKUNG: Readonly<Record<string, string>> = {
  // Soll's tables (db/schema.ts)
  betriebe: "verantwortlicher",
  mitgliedschaften: "mitgliedschaft",
  austritte: "mitgliedschaft (letzter Tag im Betrieb)",
  stempelausnahmen: "mitgliedschaft (Zeiträume, in denen die Person nicht stempelt)",
  einladungen: "einladungen",
  pins: "pin",
  stempelungen: "stempelungen",
  korrekturen: "gegeneintraege",
  monatsabschluesse: "monatsabschluesse",
  aussonderungen:
    "aussonderungen (welcher Monat nach Ablauf der Frist entfernt wurde, ohne Inhalt)",
  modellzuordnungen: "arbeitszeitmodelle",
  arbeitszeitmodelle: "arbeitszeitmodelle",
  schichten: "schichten",
  geraete: "geraete",
  erinnerungseinstellungen: "erinnerungseinstellungen",
  erinnerungen: "erinnerungen",
  push_abos: "pushAbos (ohne Endpunkt und Schlüssel: ein Geheimnis, das auf dem Gerät liegt)",
  erinnerungsregeln: "ausgenommen: Zeiten des Betriebs für Erinnerungen, keine Daten der Person",
  instanzschluessel: "ausgenommen: VAPID-Schlüssel der Instanz, keine Daten der Person",
  audit_glieder: "auditKette",
  audit_inhalte:
    "fruehereFassungen (was die Kette von geänderten und gelöschten Zeilen der Person noch enthält, ohne Geheimnisse und andere Personen); der jetzige Stand steht in den Teilen oben",
  audit_koepfe: "ausgenommen: Kopf der Kette des Betriebs, keine Daten der Person",
  standorte: "schichten (Name des Standorts), sonst Orte des Betriebs",
  schichtvorlagen: "ausgenommen: Vorlagen des Betriebs, keine Daten der Person",
  bedarfe: "ausgenommen: Bedarf des Betriebs, keine Daten der Person",
  kunden: "ausgenommen: Kunden des Betriebs, keine Daten der Person",
  projekte: "ausgenommen: Aufträge des Betriebs, keine Daten der Person",
  taetigkeiten: "ausgenommen: Tätigkeiten des Betriebs, keine Daten der Person",
  stundensaetze: "stundensaetze (nur die Sätze mit der Person, nicht die für alle)",
  projektzeiten: "projektzeiten",
  stundennachweise:
    "ausgenommen: Nachweis des Betriebs an seinen Kunden; die Buchungen der Person darin stehen unter projektzeiten, Name und Unterschrift des Kunden sind Daten eines Dritten (Art. 15 Abs. 4)",
  stundennachweis_buchungen:
    "ausgenommen: welche Buchungen ein Nachweis sperrt, die Buchungen selbst stehen unter projektzeiten",
  datev_einstellungen:
    "ausgenommen: Berater, Mandant und Lohnarten des Betriebs, keine Daten der Person",
  datev_personalnummern: "personalnummer",
  passwort_vorgaenge:
    "passwortVorgaenge (wann ein Passwort gesetzt, ein Link dafür erzeugt oder ein Passkey angelegt oder entfernt wurde und von wem, ohne den Link)",
  api_zugaenge: "zugaenge (ohne Hash und Anfang des Tokens)",
  kalender_abos: "kalender (wann ausgestellt und in welcher Sprache, ohne Hash des Tokens)",
  terminals: "stempelungen (Name des Tablets), sonst Geräte des Betriebs",
  terminal_eintraege:
    "ausgenommen: Nummer und Ergebnis der Einträge eines Tablets ohne Netz, ohne Ausweis; die Stempelung selbst steht unter stempelungen",
  ausweise: "ausweis (wann und von wem ausgestellt, ohne den Hash des QR-Codes)",
  haben_zugaenge: "ausgenommen: Adresse und Token des Betriebs für Haben, keine Daten der Person",
  haben_uebergaben:
    "ausgenommen: Leistung des Betriebs an seinen Kunden ohne Namen der Person; die Buchung selbst steht unter projektzeiten",
  karten: "karten (Art, wann und von wem eingetragen, widerrufen; ohne UID, Schlüssel und Zähler)",
  abwesenheiten:
    "abwesenheiten (Art, Zeitraum, Status, Grund, Bescheinigung ja oder nein, Kind als Nummer; keine Diagnose)",
  personenangaben:
    "personenangaben (Geburtsdatum, Wechselschicht, Arbeit auf Abruf, Zeiträume des Mutterschutzes)",
  konto_anpassungen: "kontoAnpassungen (Startsaldo, Auszahlung, Korrekturen mit Grund)",
  urlaubshinweise: "urlaubshinweise (Tag und Inhalt jedes Hinweises auf den Verfall von Urlaub)",
  verfahrensdoku_angaben:
    "ausgenommen: Angaben des Betriebs zu seiner Verfahrensdokumentation; die Person steht darin nur, wenn der Inhaber sie selbst als Verantwortliche einträgt, und die Glieder ihres Schreibens stehen unter auditKette",
  schichttausche:
    "schichttausche (angeboten, an dich gerichtet oder übernommen; Status, Zeiten, Grund einer Ablehnung, ohne die andere Person)",
  tauschregeln: "ausgenommen: ob ein Tausch eine Freigabe braucht, Einstellung des Betriebs",
  sollquellen:
    "ausgenommen: ob das Tagessoll aus dem Arbeitszeitmodell oder dem Dienstplan kommt, Einstellung des Betriebs",
  importe:
    "ausgenommen: Vorgang des Betriebs; jede übernommene Zeile der Person steht mit Import, Werkzeug und Kennung unter stempelungen und abwesenheiten, die Originaldatei enthält Daten anderer Personen (Art. 15 Abs. 4)",
  // Better Auth's tables (db/auth-schema.ts)
  user: "konto",
  session: "sitzungen",
  account: "anmeldung",
  passkey: "anmeldung",
  organization: "verantwortlicher",
  member: "mitgliedschaft (Spiegel in mitgliedschaften)",
  invitation: "ausgenommen: Einladungen per Mail kennt Soll nicht, es lädt per Link ein (S-106)",
  verification:
    "ausgenommen: kurzlebige Codes zum Bestätigen und der Hash eines offenen Links zum Zurücksetzen (er schützt das Konto), kein Teil der Aufzeichnungen",
};

/** Whether the owner's copy of someone else's Auskunft holds a table's rows, and why */
export type Freigabe = { frei: boolean; grund: string };

const frei = (grund: string): Freigabe => ({ frei: true, grund });
const aus = (grund: string): Freigabe => ({ frei: false, grund });

/**
 * The owner's copy of someone else's Auskunft (`auskunft:erteilen`) is an allowlist: it holds a
 * table only where the owner already sees its rows elsewhere in Soll; everything else, a new table
 * included, stays out (Art. 5 Abs. 1 lit. b and c DSGVO; docs/plan.md, "Auskunft"). auskunft.test.ts
 * fails for a table missing here, so a new table waits for that decision.
 */
export const INHABERKOPIE: Readonly<Record<string, Freigabe>> = {
  // Soll's tables (db/schema.ts)
  betriebe: frei("der eigene Betrieb als Verantwortlicher"),
  mitgliedschaften: frei("Rolle und Beginn, wie die Mitgliederliste sie zeigt"),
  austritte: frei("letzter Tag, den der Inhaber selbst einträgt"),
  stempelausnahmen: frei("„stempelt nicht“, das ein Inhaber selbst einträgt"),
  einladungen: frei("Name und Rolle, auf die der Betrieb selbst eingeladen hat"),
  pins: aus("der Inhaber setzt die PIN, Fehlversuche und Sperre sieht er sonst nirgends"),
  stempelungen: frei(
    "Zeiten mit jeder Änderung und ihrem Grund, wie Monat und Prüfexport sie zeigen",
  ),
  korrekturen: frei("Gegeneinträge, die der Betrieb im Monat bucht"),
  monatsabschluesse: frei(
    "Schritte des Abschlusses mit Inhalt und Prüfwert, wie der Monat sie zeigt",
  ),
  aussonderungen: frei(
    "welcher Monat nach Ablauf der Frist entfernt wurde, wie der Monat es zeigt",
  ),
  modellzuordnungen: frei("Modelle, die der Inhaber der Person zuordnet"),
  arbeitszeitmodelle: frei("Soll und Lohn, die der Inhaber festlegt"),
  schichten: frei("Schichten im Dienstplan, den der Betrieb plant, auch im Entwurf"),
  geraete: aus("Geräte und Schlüssel der Person sieht der Inhaber sonst nirgends"),
  erinnerungseinstellungen: aus(
    "welche Erinnerungen die Person abgeschaltet hat, sieht er nirgends",
  ),
  erinnerungen: aus("welche Erinnerungen an die Person gingen, sieht der Inhaber nirgends"),
  push_abos: aus("wie viele Geräte, in welcher Sprache: sieht der Inhaber nirgends"),
  erinnerungsregeln: aus("keine Daten der Person (Zeiten des Betriebs)"),
  instanzschluessel: aus("keine Daten der Person (Schlüssel der Instanz)"),
  audit_glieder: frei("nur die Glieder zu Tabellen, die hier freigegeben sind"),
  audit_inhalte: aus(
    "frühere und gelöschte Stände zeigt Soll dem Inhaber nirgends gesammelt, darunter Geräte und Anmeldung",
  ),
  audit_koepfe: aus("keine Daten der Person (Kopf der Kette)"),
  standorte: frei("Name des Standorts an der Schicht, wie der Betrieb ihn anlegt"),
  schichtvorlagen: aus("keine Daten der Person (Vorlagen des Betriebs)"),
  bedarfe: aus("keine Daten der Person (Bedarf des Betriebs)"),
  kunden: aus("keine Daten der Person (Kunden des Betriebs)"),
  projekte: aus("keine Daten der Person (Aufträge des Betriebs)"),
  taetigkeiten: aus("keine Daten der Person (Tätigkeiten des Betriebs)"),
  stundensaetze: frei("Sätze der Person, die der Inhaber unter Projekte festlegt und sieht"),
  projektzeiten: frei("Buchungen der Person, die Inhaber und Planer sehen, ändern und abrechnen"),
  stundennachweise: aus("Nachweis an den Kunden mit dessen Unterschrift, Daten eines Dritten"),
  stundennachweis_buchungen: aus("keine eigenen Daten: die Buchungen stehen unter projektzeiten"),
  datev_einstellungen: aus("keine Daten der Person (Einstellungen des Betriebs für DATEV)"),
  datev_personalnummern: frei(
    "Personalnummer, die der Inhaber in den Einstellungen für DATEV festlegt",
  ),
  passwort_vorgaenge: aus(
    "wann die Person selbst ihr Passwort ändert oder einen Passkey anlegt, sieht der Inhaber nirgends",
  ),
  api_zugaenge: aus("Zugänge der Person zur API sieht der Inhaber sonst nirgends"),
  kalender_abos: aus("ob die Person ihre Schichten abonniert, sieht der Inhaber sonst nirgends"),
  terminals: frei("Name des Tablets an der Stempelung, wie der Betrieb ihn anlegt"),
  terminal_eintraege: aus("keine eigenen Daten: die Stempelungen stehen unter stempelungen"),
  ausweise: frei(
    "ob und wann der Inhaber den QR-Code ausgestellt hat, wie die Einstellungen es zeigen",
  ),
  haben_zugaenge: aus("keine Daten der Person (Zugang des Betriebs zu Haben)"),
  haben_uebergaben: aus("keine eigenen Daten: die Buchungen stehen unter projektzeiten"),
  karten: frei(
    "welche Karten der Inhaber der Person eingetragen hat, wie die Einstellungen es zeigen",
  ),
  abwesenheiten: frei(
    "Abwesenheiten mit Art, die der Inhaber freigibt und sieht (abwesenheiten:gesundheit)",
  ),
  personenangaben: frei(
    "Angaben für die Prüfung, die der Inhaber selbst einträgt und liest (personen:angaben)",
  ),
  konto_anpassungen: frei(
    "Anpassungen der Konten, die der Inhaber selbst einträgt (konten:pflegen)",
  ),
  urlaubshinweise: frei("Hinweise auf den Verfall, die der Inhaber selbst gibt (konten:pflegen)"),
  verfahrensdoku_angaben: aus("keine Daten der Person (Angaben des Betriebs, S-902)"),
  schichttausche: frei("Tausche von Schichten, die Inhaber und Planer sehen und entscheiden"),
  tauschregeln: aus("keine Daten der Person (Einstellung des Betriebs zum Tausch)"),
  sollquellen: aus("keine Daten der Person (Einstellung des Betriebs zur Sollquelle)"),
  importe: aus(
    "Vorgang des Betriebs; die übernommenen Zeilen stehen unter stempelungen und abwesenheiten",
  ),
  // Better Auth's tables (db/auth-schema.ts)
  user: frei("nur Name und Adresse, wie die Mitglieder des Betriebs sie zeigen"),
  session: aus("wann, von wo und womit sich die Person anmeldet, sieht der Inhaber nirgends"),
  account: aus("Anmeldewege gehören zum Konto über alle Betriebe, nicht zum Betrieb"),
  passkey: aus("Anmeldewege gehören zum Konto über alle Betriebe, nicht zum Betrieb"),
  organization: frei("der eigene Betrieb als Verantwortlicher"),
  member: frei("Rolle, wie die Mitgliederliste sie zeigt"),
  invitation: aus("Einladungen per Mail kennt Soll nicht (S-106)"),
  verification: aus("kurzlebige Codes zum Bestätigen, kein Teil der Aufzeichnungen"),
};
