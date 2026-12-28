# Anmeldung: Interna

Technik hinter [Anmeldung, Rollen und Module](../anmeldung.md).

## Betriebe und Server

Ein Betrieb ist eine Organisation in Better Auth. Jede Tabelle von Soll trägt die Kennung des Betriebs, und jeder
Aufruf der API gilt dem in der Sitzung gewählten Betrieb. Better Auth signiert die Sitzungen mit `SOLL_SECRET_KEY`;
später verschlüsselt Soll damit geheime Spalten.

## Gesperrte Better-Auth-Routen

Gesperrt sind die direkten Routen zum Ändern von Benutzerdaten (`/update-user`, `/change-email`) und des Passworts
(`/change-password`, `/verify-password`), ebenso die für Einladungen, Rollen, das Entfernen oder Verlassen eines
Betriebs und das Verwalten von Passkeys. Dafür gibt es nur die Wege in der App.

## Abschalten eines Moduls

Abgelehnt wird jede Adresse unter `/api/v1/<modul>/` (`arbeitszeit`, `dienstplan`, `projektzeit`, `terminal`) mit `403`
und `{"fehler": "modul_aus", "modul": "…"}`. Ein Test liest alle Routen aus dem Server selbst und prüft jede, auch eine
später hinzugekommene.
