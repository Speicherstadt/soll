---
title: "Erinnerungen an Gehen und Pause"
description: >-
  Soll erinnert an ein vergessenes Gehen, eine fällige Pause und den offenen Monat, per Web Push oder Mail. Es
  stempelt nie selbst aus.
---

# Erinnerungen

Soll erinnert dich per Nachricht oder Mail an ein vergessenes Ausstempeln, eine fällige Pause und den offenen Monat.
Erinnerungen bekommt, wer stempelt (Modul Arbeitszeit).

| Erinnerung | Wann | Öffnet |
| --- | --- | --- |
| **Ausstempeln vergessen?** | Schicht zu lange offen (Vorgabe 10 Stunden ab Kommen) | Heute |
| **Pause fällig** | kurz vor der Pause (Vorgabe 15 Minuten): nach 6 Stunden am Stück, 30 Minuten ab 6, 45 ab 9 Stunden (§ 4 ArbZG) | Heute |
| **Monat bestätigen** | ab 9 Uhr am eingestellten Tag (Vorgabe 1.), bis du den Vormonat mit Stempelungen gültig bestätigt hast oder er abgeschlossen ist | Monatsabschluss |

**Soll stempelt nie selbst aus.** Eine Erinnerung ist nur ein Hinweis (BAG, 13.09.2022, 1 ABR 22/21).

## Einschalten

1. Öffne **Einstellungen → Erinnerungen**.
2. Tippe **Auf diesem Gerät einschalten** und erlaube Benachrichtigungen.
3. Schalte bei Bedarf einzelne Arten ab.

- **iPhone:** Zuerst Soll zum Home-Bildschirm hinzufügen.
- **Jedes Gerät** einzeln. Meldest du dich ab, ist auch das Gerät abgemeldet (wichtig bei geteilten Geräten); nach dem
  Anmelden wieder einschalten.
- **Per E-Mail, wenn kein Gerät sie bekommt** (abschaltbar): Kommt keine Nachricht an, geht die Erinnerung an deine Adresse (nur wenn der Server Mail versendet,
  [`SOLL_SMTP_URL`](installation.md#einstellungen), und du eine hast).
- **Sprache:** die der App beim Einschalten (Deutsch, Englisch, Türkisch, Polnisch, Ukrainisch, Arabisch). Nach einem
  Wechsel Gerät aus- und einschalten. Paragrafen bleiben deutsch, die Mail ist deutsch.

## Zeiten für den Betrieb

Der Inhaber stellt unter **Einstellungen → Erinnerungen** ein:

- nach wie vielen Stunden an ein offenes Gehen erinnert wird (1 bis 16),
- wie viele Minuten vor der Pause (0 bis 120),
- ab welchem Tag des Folgemonats an den Monat (1 bis 28).

## Gut zu wissen

- **In der Regel nur einmal:** je Schicht, Pausenstufe und Monat. Eine nächste Pausenstufe kann noch kommen.
- **Nicht zugestellt?** Soll versucht es später wieder, solange sie fällig ist. Ging nur die Antwort verloren, kann sie doppelt kommen.
- **Server genau beim Senden beendet:** Die Erinnerung wird nicht wiederholt.
- **Noch kein Gerät und keine Mail?** Sie kommt, sobald du ein Gerät anmeldest und sie noch fällig ist.

Wie es im Inneren funktioniert: [Interna zu den Erinnerungen](entwicklung.md#interna).
