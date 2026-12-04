import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

/*
 * The move from MOCO over its API: the owner fetches from the stand-in of MOCO
 * (apps/server/src/moco-ersatz-dienst.ts, built after MOCO's API docs), maps the person and the
 * absence kind, runs the dry run, takes over, and a second fetch creates nothing.
 */

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

/** The key the stand-in knows (apps/server/src/moco-ersatz-dienst.ts) */
const SCHLUESSEL = "moco-e2e-4711";

const axe = async (page: Page) => {
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
};

const weiter = (page: Page) =>
  page.getByRole("button", { name: t("einrichtung_weiter"), exact: true }).click();

const zahlen = (page: Page, art: string) =>
  page.getByRole("row", { name: new RegExp(`^${art}\\b`) }).getByRole("cell");

/** MOCO chosen, the fetch filled in and sent, on to the dry run */
const abrufen = async (page: Page, pruefen = false) => {
  await page.getByRole("radio", { name: "MOCO" }).check();
  await expect(page.getByText(t("umzug_anleitung_moco"))).toBeVisible();
  await weiter(page);
  await page.getByLabel(t("umzug_abruf_moco_domain")).fill("weber.mocoapp.com");
  await page.getByLabel(t("umzug_abruf_schluessel")).fill(SCHLUESSEL);
  await page.getByLabel(t("umzug_abruf_von"), { exact: true }).fill("2026-09-01");
  await page.getByLabel(t("umzug_abruf_bis"), { exact: true }).fill("2026-09-30");
  if (pruefen) await axe(page);
  await page.getByRole("button", { name: t("umzug_abruf_los") }).click();
  await expect(page.getByLabel(t("umzug_abruf_schluessel"))).toHaveValue("");
  await weiter(page);
  // Soll proposes the owner for MOCO's "Jonas Weber" and leave for "Urlaub"
  await expect(page.getByLabel("Jonas Weber")).toHaveValue(/.+/);
  await expect(page.getByLabel("Urlaub")).toHaveValue("urlaub");
  if (pruefen) await axe(page);
  await weiter(page);
  await weiter(page);
  await page.getByRole("button", { name: t("umzug_probelauf") }).click();
};

test("the owner fetches from MOCO, takes it over, and a second fetch creates nothing", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/umzug");

  await abrufen(page, true);
  for (const [art, neu] of [
    ["umzug_art_zeiten", "3"],
    ["umzug_art_abwesenheiten", "2"],
  ] as const)
    await expect(zahlen(page, t(art))).toHaveText([t(art), neu, "0", "0", "0"]);
  await page.getByRole("button", { name: t("umzug_uebernehmen"), exact: true }).click();
  await expect(
    page.getByText(/^Übernommen\. Die Originaldatei liegt unter ihrem SHA-256 [0-9a-f]{64}\.$/),
  ).toBeVisible();

  await page.getByRole("button", { name: t("umzug_neu_beginnen") }).click();
  await abrufen(page);
  for (const [art, vorhanden] of [
    ["umzug_art_zeiten", "3"],
    ["umzug_art_abwesenheiten", "2"],
  ] as const)
    await expect(zahlen(page, t(art))).toHaveText([t(art), "0", vorhanden, "0", "0"]);
});

test("a wrong key is refused with its reason", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/umzug");
  await page.getByRole("radio", { name: "MOCO" }).check();
  await weiter(page);
  await page.getByLabel(t("umzug_abruf_moco_domain")).fill("weber");
  await page.getByLabel(t("umzug_abruf_schluessel")).fill("falsch");
  await page.getByRole("button", { name: t("umzug_abruf_los") }).click();
  await expect(
    page.getByText(t("umzug_abruf_zugang_abgelehnt").replace("{werkzeug}", "MOCO")),
  ).toBeVisible();
});
