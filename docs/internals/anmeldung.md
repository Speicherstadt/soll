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

## Feldnamen, Fehlercodes und Umsetzung

Details, die auf den Bedienseiten fehlen, im Wortlaut.

**anmeldung, Konto und Anmeldung**

- Aufrufe unter `/api/auth/*` (Anmeldung, Registrierung) begrenzt der Server je Client-IP (`SOLL_TRUSTED_PROXIES`, siehe Einstellungen).

**anmeldung, Was nach außen sichtbar ist**

- Eine Anfrage per Mail steht erst darin, wenn der Link benutzt wurde, sonst könnten Fremde die Kette füllen.

**anmeldung, Passkeys**

- Sonst könnte jemand an einem unbeaufsichtigten Gerät still einen bleibenden Zugang schaffen.

**anmeldung, Rolle ändern**

- Ein Betrieb behält immer mindestens einen Inhaber, für den kein Austritt eingetragen ist; das prüft der Server in derselben Transaktion, in der er schreibt, auch bei zwei Anfragen zugleich.
