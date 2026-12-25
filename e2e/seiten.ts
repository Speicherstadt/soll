import type { Page } from "@playwright/test";

/** Every page of the app with the message that titles it (the `pages` check reads the paths) */
export const SEITEN = [
  { pfad: "/", titel: "nav_heute" },
  { pfad: "/zeiten", titel: "nav_zeiten" },
  { pfad: "/abwesenheiten", titel: "nav_abwesenheiten" },
  { pfad: "/dienstplan", titel: "nav_dienstplan" },
  { pfad: "/projekte", titel: "nav_projekte" },
  { pfad: "/auswertungen", titel: "nav_auswertungen" },
  { pfad: "/einstellungen", titel: "nav_einstellungen" },
  { pfad: "/mehr", titel: "nav_mehr" },
] as const;

/** On a phone the stamps of Heute are folded where the stopwatch shares the page (#142): opens them */
export const stempelungenAufklappen = async (page: Page, titel: string): Promise<void> => {
  const liste = page.getByRole("list", { name: titel });
  const kopf = page.locator("summary", { hasText: titel });
  await liste.or(kopf).first().waitFor();
  if (!(await liste.isVisible())) await kopf.click();
};
