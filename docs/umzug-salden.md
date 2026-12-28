---
title: "Salden beim Umstieg übernehmen"
description: >-
  Überstunden und Resturlaub zu einem Stichtag zu Soll mitbringen, mit Vorlage, Vorschau und Probelauf, je Person.
---

# Salden zum Stichtag übernehmen

Wechselst du mitten im Jahr, bringst du Überstunden und Resturlaub mit. Übernehmen kannst du nur als **Inhaber**. [Alle Wege und der gemeinsame Ablauf](umzug.md).

1. Lade im ersten Schritt die Vorlage `soll-salden.csv`.
2. Trage je Person eine Zeile `saldo` ein: **Stichtag** (ein Monatserster), **Überstunden**, **Resturlaub**, wie das alte
   Tool sie an diesem Tag zeigt (eine Zahl darf fehlen).
3. Lade sie hoch, prüfe die Vorschau gegen das alte Tool, dann Probelauf und Übernehmen.

```text
Typ;Kennung;Person;Datum;Überstunden;Resturlaub
saldo;s-1;Sandra Kühn;01.10.2026;-3:15;8,5
```

!!! warning "Resturlaub heißt alles Offene"

    Resturlaub ist **aller** Urlaub, der am Stichtag offen ist, auch der des laufenden Jahres. In Clockodo: Anspruch plus
    Übertrag des Jahres minus genommene Tage.

Ab dem Stichtag rechnet Soll selbst ([so rechnet es](konten.md#salden-zum-stichtag)). Die Überstunden werden der
Startsaldo.

## Wann eine Zeile abgelehnt wird

- die Person hat schon einen Startsaldo (auch zwei Zeilen für sie),
- Stichtag in der Zukunft oder vor dem Eintritt (auch die mitgebrachten Zeiten zählen als Eintritt),
- Stichtag in oder nach einem abgeschlossenen Monat,
- Resturlaub, sobald ein Hinweis auf Verfall gegeben wurde.

## Gut zu wissen

- **Gespeichert** als Anpassung mit Grund „übernommen aus Soll-CSV (Import …)“, vor den alten Abschlüssen; der Prüfwert
  der Person deckt den Saldo.
- **Zweiter Lauf:** „schon da“. Geänderte Werte meldet Soll, ohne zu überschreiben; korrigiert wird unter Konten mit Grund.
- **Clockodo, Kimai, Personio** liefern keine Salden: Die Zahl kommt über diese Vorlage. Kimai führt kein Konto,
  Clockodos Jahresberichte sind nicht eindeutig beschrieben, Personios API hat keinen Endpunkt.
