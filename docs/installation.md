---
title: Installation
description: >-
  Soll selbst betreiben: mit Docker Compose, Podman Quadlet oder als einzelne Datei; Einstellungen,
  Sicherung und Wiederherstellung, Update.
---

# Installation

Soll ist ein Container, der alles mitbringt: den Server, die Datenbank (SQLite in einer Datei) und
die App für Browser, Handy und Terminal. Ein Datenbankserver ist nicht nötig. Das Image gibt es für
amd64 (PC, Server) und arm64 (Raspberry Pi 4 und 5, viele NAS).

Das Image liegt auf Docker Hub (`tristanteu/soll`) und unter `ghcr.io/speicherstadt/soll`; was sich je
Version ändert, steht beim [neuesten Release](https://github.com/Speicherstadt/soll/releases/latest).
Selbst bauen geht aus dem Repository mit `docker build -f Containerfile -t soll .`; dann trägst du
`soll` statt des Images von Docker Hub ein.

## Was du brauchst

- einen Rechner mit Docker (mit Compose) oder Podman ab Version 4.4,
- eine Adresse mit HTTPS davor, etwa über Caddy, Traefik oder den Reverse Proxy deines NAS:
  Passkeys und die Offline-App (Service Worker) funktionieren nur über HTTPS, Passkeys außerdem nur
  mit einem Namen, nicht mit einer IP-Adresse; ändert sich der Name später, gelten sie nicht mehr,
- einen Schlüssel: 32 Zufallsbytes in Base64.

```sh
openssl rand -base64 32
```

Den Schlüssel bewahrst du getrennt von der Datenbank auf, etwa im Passwortmanager. Ohne ihn startet
Soll nicht, und eine Sicherung startet nur mit demselben Schlüssel wieder: Er verschlüsselt die
Schlüssel für Web Push und die Abos der Geräte.

## Docker Compose

Im Repository liegen [`deploy/compose.yaml`](https://github.com/Speicherstadt/soll/blob/main/deploy/compose.yaml)
und [`deploy/soll.env.example`](https://github.com/Speicherstadt/soll/blob/main/deploy/soll.env.example).

```sh
mkdir soll && cd soll
curl -fsSLO https://raw.githubusercontent.com/Speicherstadt/soll/main/deploy/compose.yaml
curl -fsSL -o soll.env https://raw.githubusercontent.com/Speicherstadt/soll/main/deploy/soll.env.example
# in soll.env: SOLL_SECRET_KEY und SOLL_URL eintragen
docker compose up -d
```

Soll lauscht dann auf `127.0.0.1:8200`; der Reverse Proxy leitet die Adresse aus `SOLL_URL` dorthin.
Beim ersten Aufruf führt die App durch die [Einrichtung](einrichtung.md). Der Schlüssel steht nur
in `soll.env`, nie in `compose.yaml` und nie im Image.

## Podman Quadlet

Für Podman liegen unter
[`deploy/quadlet/`](https://github.com/Speicherstadt/soll/tree/main/deploy/quadlet) ein Container
und ein Volume. Als normaler Benutzer:

```sh
mkdir -p ~/.config/containers/systemd ~/.config/soll
cp deploy/quadlet/* ~/.config/containers/systemd/
cp deploy/soll.env.example ~/.config/soll/soll.env
# darin SOLL_URL eintragen (und SMTP); die Zeile SOLL_SECRET_KEY löschen
openssl rand -base64 32 | podman secret create soll-secret-key -
systemctl --user daemon-reload
systemctl --user start soll
loginctl enable-linger "$USER"   # läuft auch ohne Anmeldung weiter
```

Der Schlüssel liegt hier als Podman-Secret, nicht in einer Datei. `AutoUpdate=registry` erlaubt
`podman auto-update`, neue Images zu ziehen und den Dienst neu zu starten.

## Als einzelne Datei

Wer keinen Container will, baut Soll aus dem Repository mit Bun:

```sh
bun install --frozen-lockfile
bun run --cwd apps/web build && bun run --cwd apps/server build
SOLL_SECRET_KEY=… SOLL_URL=https://soll.example.de SOLL_DATA_DIR=/var/lib/soll \
  SOLL_WEB_DIR=apps/web/dist apps/server/dist/soll
```

`apps/server/dist/soll` ist der ganze Server mit allen Migrationen; `apps/web/dist` ist die App.

## Einstellungen

| Variable | Im Image | Bedeutung |
| --- | --- | --- |
| `SOLL_SECRET_KEY` | – (Pflicht) | 32 Bytes in Base64; ohne startet Soll nicht |
| `SOLL_URL` | `http://localhost:8200` | Adresse, unter der Soll erreichbar ist: Links zum Einladen und zum Zurücksetzen eines Passworts, Passkeys, Herkunftsprüfung (CSRF) und die Prüfseite auf dem Stundenzettel |
| `SOLL_SMTP_URL` | – | SMTP für Mail, etwa `smtps://soll:passwort@mail.example.de:465` (TLS) oder `smtp://…:587` (verbindliches STARTTLS; `?tls=no` nur für ein unverschlüsseltes lokales Relay); nur zusammen mit `SOLL_MAIL_VON` |
| `SOLL_MAIL_VON` | – | Absender, etwa `Soll <soll@example.de>` |
| `SOLL_BACKUP_KEEP` | – | tägliche [Sicherung](#taeglich) durch den Server; die Zahl (1 bis 9999) sagt, wie viele Stände bleiben. Ohne sie sichert der Server nicht selbst |
| `SOLL_IMPORT_ALLOWED_ORIGINS` | – | Ursprünge, die ein [Umzug](umzug.md#kimai) und die [Verbindung zu Haben](projektzeit.md) abrufen dürfen, obwohl sie `http` sind oder im eigenen Netz liegen, etwa `https://kimai.intern` oder `http://haben:3000`; mehrere mit Komma. Sonst nur öffentliche `https`-Adressen |
| `SOLL_TRUSTED_PROXIES` | – | Reverse Proxys (IPs oder CIDR-Netze), deren `X-Forwarded-For` für die Client-IP gilt; leer wird der Header ignoriert. Die Vorlage nennt `127.0.0.1,172.16.0.0/12`, das passt zu Docker mit seinen üblichen Netzen; steht der Proxy anderswo oder nutzt du Podman, dessen Adresse. Liegt euer eigenes Netz in `172.16.0.0/12`, nur die genaue Adresse des Proxys: Sonst kann jemand dort seine Adresse fälschen. Fehlt sie, gelten die [Grenze für Anmeldungen](anmeldung.md) und die der [Prüfseite](monatsabschluss.md) für alle zusammen |
| `SOLL_REGISTRIERUNG` | `offen` | `zu`: Neue Konten gibt es nur noch mit [Einladung](anmeldung.md#einladung-ohne-e-mail). Das erste Konto einer leeren Instanz geht immer. Empfohlen, wenn die Instanz einem Betrieb gehört |
| `SOLL_PORT` | `8200` | Port im Container |
| `SOLL_HOST` | `0.0.0.0` | Adresse im Container |
| `SOLL_DATA_DIR` | `/data` | Datenverzeichnis mit `soll.db`, den Sicherungen unter `backups/` und den Originaldateien der Importe unter `dateien/` |
| `SOLL_WEB_DIR` | `/app/web` | der Build der App; ohne liefert der Server nur die API aus |
| `SOLL_VERSION` | Tag des Release | Version, die `/health` meldet |

Das Image läuft als Benutzer ohne Root-Rechte (65532) und kommt mit schreibgeschütztem Dateisystem
aus; nur `/data` wird beschrieben. Die mitgelieferten Dateien für Compose und Quadlet schalten das
ein und nehmen dem Container alle Capabilities.

## Sicherung

`soll backup` schreibt eine Kopie der Datenbank, während Soll weiterläuft. Die Kopie ist in sich
stimmig: SQLite schreibt mit `VACUUM INTO` genau den Stand, der beim Start der Sicherung gespeichert
war, auch was noch im Write-Ahead-Log liegt. Soll prüft die Kopie danach und überschreibt nie eine
vorhandene Datei.

```sh
# Docker Compose
docker compose exec soll soll backup
# Podman
podman exec soll soll backup
# eigenes Ziel im Container
docker compose exec soll soll backup /data/backups/vor-dem-update.db
```

Ohne Ziel landet die Sicherung unter `/data/backups/soll-<Zeitpunkt in UTC>.db` im Volume.

### Täglich { #taeglich }

Der Server sichert selbst, ohne cron, mit Docker, Podman und als einzelne Datei. In `soll.env` steht
dafür, wie viele Stände bleiben (die Vorlage schaltet es ein):

```sh
SOLL_BACKUP_KEEP=14
```

- **Wann:** einmal am Tag ab 3:15 Uhr deutscher Zeit, mit demselben Befehl und derselben Prüfung wie
  oben, in einem eigenen Prozess; Soll antwortet währenddessen weiter. Fehlt nach einem Neustart der
  Stand des Tages, holt Soll ihn gleich nach; ist er da, entsteht kein zweiter.
- **Wohin:** `/data/backups/soll-auto-<Zeitpunkt in UTC>.db`. Während des Schreibens endet der Name
  auf `.teil`, erst die geprüfte Datei bekommt den richtigen.
- **Was gelöscht wird:** nach einer gelungenen Sicherung die ältesten Dateien mit genau diesem Namen,
  bis die eingestellte Zahl übrig ist. Sicherungen von Hand (`soll-…` ohne `auto`, eigene Namen),
  Unterordner und Verknüpfungen bleiben liegen. Einen Stand, der länger bleiben soll, benennst du um.
  Solange in der Datenbank kein Betrieb fertig eingerichtet ist, löscht Soll nichts: Startet es nach
  einem Verlust mit leerer Datenbank, bleiben die alten Stände.
- **Mehrere Instanzen:** Je Instanz ein eigener Ordner `backups/`. In einem gemeinsamen hält eine den
  Stand der anderen für ihren.
- **Abschalten:** Ohne `SOLL_BACKUP_KEEP` löscht Soll auch nichts mehr. Die Dateien `soll-auto-…`,
  die noch da sind, räumst du dann selbst weg.
- **Wenn es scheitert:** Im Log steht `{"msg":"backup failed","grund":"…"}`, Soll läuft weiter,
  löscht nichts und versucht es nach einer Stunde wieder. Gelingt es, steht dort `backup written`.
    - `kein_platz`: Es ist weniger frei, als die Datenbank groß ist, plus 32 MB Reserve. Eine
      kleinere Zahl hilft dann nicht, weil Soll erst nach einer gelungenen Sicherung löscht; schaffe
      von Hand Platz.
    - `nicht_schreibbar`: Der Datenträger ist voll, oder Soll darf in den Ordner nicht schreiben.
    - `kaputt`: SQLite findet Schäden in der Datenbank oder in der Kopie.

Bis v0.1.0 lag für Podman ein `soll-backup.timer` bei. Nach der Anleitung kopiert lief er nie, weil
Quadlet Timer nicht liest: Trage `SOLL_BACKUP_KEEP` ein und lösche `soll-backup.*` aus
`~/.config/containers/systemd/`. Wer schon einen cron-Eintrag für `soll backup` hat, behält ihn oder ersetzt ihn
durch die Einstellung; seine alten Dateien räumt Soll nicht weg.

**Auslagern bleibt deine Aufgabe:** Die Stände liegen im selben Volume wie die Datenbank und gehen
mit dem Datenträger verloren. Das Backup des Rechners (restic, Borg, das NAS) nimmt sie von dort mit,
verschlüsselt sie, bringt sie auf ein anderes Gerät und räumt dort alte weg.

### Was darin ist

Die Sicherung enthält die Arbeitszeiten mit allen Gliedern der [Audit-Kette](audit-kette.md). Die
Originaldateien der [Importe](umzug.md) liegen daneben unter `/data/dateien/` und kommen mit dem
Backup des Volumes mit; `soll backup` kopiert nur die Datenbank. Für
Aufzeichnungen nach § 16 Abs. 2 ArbZG und § 17 MiLoG gelten zwei Jahre, für lohnrelevante Unterlagen
sechs bis acht Jahre (§ 147 AO); so lange sollten auch Sicherungen erreichbar bleiben.

## Ausgesperrter Inhaber

Hat der einzige Inhaber sein Passwort vergessen und versendet der Server keine Mail, erzeugt der
Betreiber einen Link, während Soll weiterläuft:

```sh
# E-Mail-Adresse oder Benutzername des Kontos
docker compose exec soll soll password-link jonas@example.de
podman exec soll soll password-link jonas@example.de
```

Die Ausgabe ist eine Zeile JSON mit dem Link und seinem Ablauf:

```json
{"msg":"password link","link":"https://soll.example.de/passwort/…","gueltigBis":"…"}
```

Der Link gilt eine Stunde und nur einmal; ihn bekommt nur die Person selbst. Der Befehl hilft jedem
Konto, auch einem in mehreren Betrieben, und steht mit dem Akteur `betreiber` in der
[Audit-Kette](audit-kette.md) jedes davon. Er gibt keine neue Macht: Wer ihn ausführen kann, kann auch
die Datenbank ändern. Mehr unter
[Passwort ändern und zurücksetzen](anmeldung.md#passwort-andern-und-zurucksetzen).

## Wiederherstellung

`soll restore <datei>` legt eine Sicherung in ein leeres Datenverzeichnis. Liegt dort schon eine
`soll.db`, lehnt Soll ab: Erst wird der Server gestoppt und die alte Datenbank beiseitegelegt. Das
Volume bleibt: Darin liegen auch die übrigen Sicherungen und unter `dateien/` die Originale der
Importe, die in keiner Sicherung der Datenbank stecken.
Danach prüft Soll die Audit-Kette jedes Betriebs und nennt das Ergebnis; findet die Prüfung etwas,
ist die Datenbank trotzdem wiederhergestellt, der Befehl endet aber mit Code 1.

Originale, die älter als 24 Stunden sind und die die eingespielte Datenbank nicht nennt, also die von
Importen nach der Sicherung, verschiebt der Server nach dem Start nach `dateien/papierkorb/` und
löscht sie dort nach 30 Tagen. Spielst du bis dahin eine Datenbank ein, die sie nennt, legt er sie
von selbst zurück.

Mit Docker Compose:

```sh
docker compose down
# die alte Datenbank beiseitelegen, in einen Ordner mit Datum im Volume
# (auf einem neuen Rechner ohne alte Daten weglassen)
docker run --rm -v soll_daten:/data docker.io/library/busybox \
  sh -c 'alt=/data/alt-$(date +%Y%m%d-%H%M%S) && mkdir $alt && mv /data/soll.db* $alt/'
docker compose run --rm soll restore /data/backups/soll-auto-2026-11-20T02-15-07Z.db
docker compose up -d
```

Liegt die Sicherung außerhalb des Volumes, etwa aus dem Backup des Rechners:
`docker compose run --rm -v ./sicherung.db:/sicherung.db:ro soll restore /sicherung.db`. Stimmt danach
alles, löschst du den Ordner `/data/alt-…` auf demselben Weg.

Mit Podman ebenso, zwischen `systemctl --user stop soll` und `systemctl --user start soll`; statt
`docker compose run --rm soll` steht dann `podman run --rm -v soll:/data docker.io/tristanteu/soll:latest`,
und das Volume heißt `soll`.

Die Ausgabe ist eine Zeile JSON:

```json
{"msg":"restored","ziel":"/data/soll.db","betriebe":[{"betriebId":"…","befunde":0}]}
```

Klappt es nicht, steht der Grund in `grund`. Die Sicherung ist nur bei `kaputt` beschädigt; bei
`neuere_version` hat eine neuere Version von Soll sie geschrieben (dann die nehmen), bei
`nicht_schreibbar` darf Soll nicht ins Datenverzeichnis schreiben, oder der Platz reicht nicht, bei
`nicht_lesbar` darf der Benutzer des Images (65532) die Sicherung nicht lesen (`chmod o+r`).

Gestartet wird mit demselben `SOLL_SECRET_KEY` wie zur Zeit der Sicherung. Eine Sicherung aus
einer älteren Version bringt der Server beim Start auf den neuesten Stand; eine aus einer neueren
Version startet eine ältere nicht.

## Update

```sh
docker compose exec soll soll backup   # vorher sichern
docker compose pull && docker compose up -d
```

Mit Podman zieht `podman auto-update` das neue Image. Beim Start wendet Soll neue Migrationen an;
ein Zurück auf eine ältere Version geht nur über die Sicherung von vorher.

## Releases

Ein Tag `vX.Y.Z` baut das Image für amd64 und arm64 (jede Architektur auf ihrem eigenen Runner) und
veröffentlicht es als `:x.y.z`, `:x.y` und `:latest`, ein Tag `vX.Y.Z-rc.N` als `:next`; von Hand
auf `main` gestartet entsteht `:edge`. Der Release-Workflow (`.github/workflows/release.yml`) nutzt
den gemeinsamen Docker-Release aus
[firsttris/workflows](https://github.com/firsttris/workflows#docker-release) und veröffentlicht nur,
wenn das Secret `DOCKER_PAT` gesetzt ist. Jeder Pull Request baut das Image für amd64, startet es
mit leerem Datenverzeichnis und prüft `/health`, Sicherung und Wiederherstellung
(`scripts/image-test.sh`).
