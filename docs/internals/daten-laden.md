# Daten laden

Interna zu [Entwicklung](../entwicklung.md); nicht Teil der Website.

Daten vom Server lädt die App mit `@tanstack/solid-query` (v6, für Solid 2), nicht mit eigenen
Ladern aus Effekt und Signal:

- Jede Ressource steht mit Schlüssel und Pfad in `apps/web/src/abfragen/schluessel.ts`. Der
  Schlüssel beginnt mit dem API-Pfad, die Parameter folgen als Objekt
  (`["/api/v1/arbeitszeit/monat", { monat, nutzerId }]`), so trifft `alle(PFAD.monat)` jeden Monat.
  Die Woche unter **Zeiten** liegt mit ihrem Schlüssel unter dem Monat, denn was einen Monat ändert,
  ändert seine Wochen.
- Den Typ ihrer Antwort nimmt jede Ressource vom Server: `route<typeof zeitRouten, "/personen">(…)`
  bindet den Pfad an die Route, die ihn beantwortet (Gruppe der Routen, Pfad in der Gruppe, Methode;
  ohne Angabe `$get`). `apps/server/src/routes/antworttyp.ts` liest den Typ aus der Kette von Hono.
  Das Web kennt den Server nur als Typen (`references` in `apps/web/tsconfig.json`, nur
  `import type`); antwortet eine Route anders, wird `tsc -b` im Web rot. Antworttypen werden nicht
  kopiert: Ein Typ im Web ist `Daten<typeof ressourcen.…>` oder ein Teil davon.
- `api()` gibt die Antwort ohne Typ zurück (`Antwort<unknown>`); einen Typ bekommt sie nur über
  `anfrage(ziel)` mit einer Route aus `route()`. Das ist die einzige Stelle, an der JSON einen Typ
  erhält; zur Laufzeit wird die Antwort nicht geprüft. Eine Ablehnung (`{ fehler }`) gehört nicht
  zum Typ. Gibt ein Weg einer Route eine rohe `Response` statt `c.json()` zurück, verliert die ganze
  Route ihren Typ, weil Hono deren Inhalt nicht kennt; solche Ablehnungen tragen ihren Typ
  (`TypedResponse`, wie in `routes/importe.ts`).
- Die Demo (`apps/web/src/demo/`) antwortet mit denselben Typen: Ihre Antworten auf Lesen (`GET`)
  sowie Kalender und Angaben im Dienstplan sind mit `satisfies Daten<…>` oder als Rückgabetyp gegen
  die Route geprüft. Schreibende Wege antworten meist nur `{ ok: true }` und sind nicht geprüft.
- `abfrage()` (`abfragen/abfrage.ts`) liest eine Ressource. Ihre Daten sind die Antwort von
  `anfrage()` als Wert (`ok`, `daten` oder `fehler`): Eine Ablehnung oder fehlendes Netz zeigt
  dieselben Texte wie zuvor und erreicht nie eine Fehlergrenze. Gelesen wird unter `<Loading>`; das
  erste Laden zeigt den Platzhalter der Grenze, ein späteres Neuladen behält den alten Stand, bis der
  neue da ist.
  Schlägt ein späteres Neuladen fehl, bleibt der zuletzt geladene Stand zu sehen (`daten()` liest
  ihn als `letzte`), und die Seite nennt den Fehler daneben.
- `aenderung()` und `schreiben()` schreiben über eine Mutation und machen danach die Schlüssel
  ungültig, die sich ändern. Das Neuladen läuft in der Aktion der Mutation, das Ende des Schreibens
  und die neuen Daten erscheinen zusammen; `isPending` der Mutation sperrt den Knopf solange.
- Ein Client für die ganze App (`abfragen/client.ts`, in `main.tsx` bereitgestellt): kein
  Wiederholen, Abfragen auch offline (sie kommen als „kein Netz“ zurück), kein Neuladen bei Fokus
  oder Netzwechsel, weil ein Terminal den Fokus ständig wechselt. Nur der Tag auf Heute und unter
  Zeiten (`zeiten/quelle.ts`) lädt neu, sobald die App wieder zu sehen ist, damit ein Stempel vom
  Terminal erscheint („Heute im Betrieb“ ebenso, `zeiten/imBetrieb.tsx`), und nach einem Laden ohne Netz, sobald das Netz zurück ist, sonst alle 15
  Sekunden; das Terminal selbst fragt ihn nie ab. Der Cache gehört einer Person in
  einem Betrieb; beim Abmelden oder Wechsel leert ihn `sitzung.ts`.
- Die Offline-Warteschlange von Heute (`apps/web/src/offline/`) bleibt eigen; nach dem
  Senden macht sie den Tag ungültig.
- Das Terminal fragt seinen Stand mit dem Token des Geräts statt einer Sitzung ab, als Abfrage je
  Terminal; gesperrt fragt es alle 15 Sekunden nach (`refetchInterval`), und jede Antwort zählt,
  auch eine wie die vorige (`terminal/ablauf.ts`).
- Eigen bleiben auch die Sitzung (`sitzung/sitzung.ts`: sie entscheidet, wem der Cache gehört, und
  leert ihn, gilt offline aus dem Gerät und wird vor jeder Route geprüft) und die einmaligen Schritte
  ohne Daten im Cache: Anmelden, Registrieren, Abmelden, eine Einladung annehmen, die Prüfseite und
  die Schritte der Einrichtung. Was sie ändern, steht in der Sitzung; danach fragen sie sie neu
  (`sitzungNeu()`).
