/**
 * The colors an order may carry (#156), by name: a fixed palette instead of a free value, so the app
 * keeps its contrast in light and dark. The names are what the API gives out.
 */
export const PROJEKT_FARBEN = [
  "blau",
  "tuerkis",
  "gruen",
  "indigo",
  "violett",
  "pink",
  "orange",
  "grau",
] as const;

export type ProjektFarbe = (typeof PROJEKT_FARBEN)[number];
