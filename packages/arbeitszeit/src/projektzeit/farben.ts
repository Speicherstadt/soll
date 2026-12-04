/**
 * The colors an order may carry (#156): a fixed palette instead of a free value, so the app keeps
 * its contrast in light and dark. The API takes the name and gives out the name with its value; the
 * app draws the same value, so a program at the API shows exactly what the app shows.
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

/** One value per color, at least 3:1 against every surface of light and dark (farben.test.ts) */
export const FARBWERTE: Record<ProjektFarbe, string> = {
  blau: "#3b82f6",
  tuerkis: "#0d9488",
  gruen: "#5d960b",
  indigo: "#6366f1",
  violett: "#8b5cf6",
  pink: "#db2777",
  orange: "#ea580c",
  grau: "#78716c",
};

/** The value of an order's color, or null for none (and for a name the palette no longer has) */
export const farbwert = (farbe: string | null): string | null =>
  farbe !== null && Object.hasOwn(FARBWERTE, farbe) ? FARBWERTE[farbe as ProjektFarbe] : null;
