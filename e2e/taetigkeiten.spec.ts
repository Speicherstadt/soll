import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema, uebergaengeFertig } from "./thema.ts";

// #147: the fixed activities can be hidden; a business without employees starts without them
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

const FREELANCER = { beschaeftigte: false, schichten: false, kunden: true, stempelort: false };
const fahrt = { name: t("taetigkeit_fahrt") };

const taetigkeiten = async (page: Page) => {
  await page.goto("/projekte");
  await page.getByRole("tab", { name: t("projekte_tab_taetigkeiten") }).click();
};

/** The options of the activity select of the stopwatch */
const auswahl = async (page: Page) => {
  await page.goto("/");
  return page.getByLabel(t("stoppuhr_taetigkeit")).getByRole("option");
};

test("a fixed activity is hidden from the stopwatch and shown again @phone", async ({ page }) => {
  await betriebAnlegen(page);
  await taetigkeiten(page);
  await page.getByRole("button", { name: t("taetigkeit_ausblenden", fahrt) }).click();
  await expect(page.getByRole("row", { name: new RegExp(fahrt.name) })).toContainText(
    t("taetigkeit_ausgeblendet"),
  );
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    await uebergaengeFertig(page);
    expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  }
  await expect(await auswahl(page)).toHaveText([
    t("taetigkeit_werkstatt"),
    t("taetigkeit_lager"),
    t("taetigkeit_schulung"),
  ]);
  await taetigkeiten(page);
  await page.getByRole("button", { name: t("taetigkeit_einblenden", fahrt) }).click();
  await expect(await auswahl(page)).toHaveCount(4);
});

test("a business without employees sees none of them and reads what to do @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await expect(await auswahl(page)).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText(t("taetigkeit_keine"));
  await taetigkeiten(page);
  await page.getByRole("button", { name: t("taetigkeit_einblenden", fahrt) }).click();
  await expect(await auswahl(page)).toHaveText([fahrt.name]);
});

test("the overview names the fixed activities instead of showing empty labels @phone", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/projekte");
  const karte = page.getByRole("main").locator("dl").first();
  for (const name of ["fahrt", "werkstatt", "lager", "schulung"])
    await expect(karte.getByText(t(`taetigkeit_${name}`), { exact: true })).toBeVisible();
});
