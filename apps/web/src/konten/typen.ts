import type { Daten, ressourcen } from "../abfragen/schluessel.ts";

/** GET /api/v1/arbeitszeit/konten */
export type Konten = Daten<typeof ressourcen.konten>;

/** The leave account; without the right to see sickness only what is left of another person */
export type Urlaub = Konten["urlaub"];

export type Ueberstunden = Konten["ueberstunden"];

/** Why the server shows no balance: a value is missing, or months were removed */
export type Luecke = Extract<Urlaub, { ok: false }>;

export type Anpassung = Konten["anpassungen"][number];

export type Anpassungsart = Anpassung["art"];

export type Hinweis = Konten["hinweise"][number];
