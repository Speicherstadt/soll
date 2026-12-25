import { expect, type Locator, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

// DESIGN.md: touch targets of at least 44 px on a phone, 36 px fields on a desktop (#186)
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

const hoehen = async (bereich: Page | Locator) => {
  const felder = bereich.locator(
    'main input:not([type="checkbox"], [type="radio"], [type="file"]):visible, main select:visible',
  );
  await expect(felder.first()).toBeVisible();
  return Promise.all((await felder.all()).map(async (f) => (await f.boundingBox())?.height ?? 0));
};

test("fields and buttons are 44 px on a phone and 36 px on a desktop @phone", async ({
  page,
  isMobile,
}) => {
  const hoehe = isMobile ? 44 : 36;
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/projektzeit/kunden", { name: "Elbhof" });
  // selects and date fields
  await page.goto("/projekte?reiter=auswertung");
  await page.locator("main summary").first().click({ trial: true });
  if (isMobile) await page.locator("main summary").first().click();
  expect(new Set(await hoehen(page))).toEqual(new Set([hoehe]));
  // the button of the default size and the combobox in its dialog
  await page.goto("/projekte");
  const anlegen = page.getByRole("button", { name: t("auftrag_anlegen") });
  expect((await anlegen.boundingBox())?.height).toBe(hoehe);
  await anlegen.click();
  const dialog = page.getByRole("dialog");
  for (const feld of await dialog.locator('input:not([type="checkbox"]), select').all()) {
    expect((await feld.boundingBox())?.height).toBe(hoehe);
  }
});

// review of PR #229: the taller fields must not squeeze what sets its own height
test("fields with their own height keep it, buttons and icons sit right @phone", async ({
  page,
  isMobile,
}) => {
  await betriebAnlegen(page);
  await page.goto("/verfahrensdoku");
  const mehrzeilig = page.locator("main textarea[rows='3']").first();
  await expect(mehrzeilig).toBeVisible();
  expect((await mehrzeilig.boundingBox())?.height).toBeGreaterThan(50);
  if (!isMobile) return;
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_konto") }).click();
  const zugang = page.getByRole("button", { name: t("zugang_anlegen") });
  expect((await zugang.boundingBox())?.height).toBe(44);
  await page.goto("/zeiten");
  const datum = page.getByRole("textbox", { name: t("zeiten_datum"), exact: true });
  // both at once: the page above is still loading and moves them between two measurements
  const versatz = await datum.evaluate((feld) => {
    const mitte = (el: Element) =>
      el.getBoundingClientRect().y + el.getBoundingClientRect().height / 2;
    const knopf = feld.parentElement?.querySelector("button");
    return knopf ? mitte(knopf) - mitte(feld) : null;
  });
  expect(versatz).toBe(0);
});

// the wider icon buttons must not take the width of the color below the name
for (const locale of ["de", "tr", "uk"] as const)
  test.describe(`in ${locale}`, () => {
    test.use({ locale });
    test("every color of an order is readable at 390 px @phone", async ({ page, isMobile }) => {
      test.skip(!isMobile, "the color stands below the name on a phone only");
      await page.setViewportSize({ width: 390, height: 844 });
      await betriebAnlegen(page);
      const { kundeId } = await senden(page, "POST", "/api/v1/projektzeit/kunden", {
        name: "Elbhof",
      });
      await senden(page, "POST", "/api/v1/projektzeit/projekte", {
        kundeId,
        name: "Bad Elbhof",
        farbe: "blau",
        budgetMinuten: 2400,
      });
      await page.goto("/projekte");
      const farbe = page.getByRole("row", { name: /Bad Elbhof/ }).locator("select:visible");
      await expect(farbe).toHaveValue("blau");
      await page.evaluate(() => document.fonts.ready);
      const abgeschnitten = await farbe.evaluate((element) => {
        const feld = element as HTMLSelectElement;
        const stil = getComputedStyle(feld);
        const stift = document.createElement("canvas").getContext("2d");
        if (!stift) return ["no canvas"];
        stift.font = stil.font;
        const platz =
          feld.clientWidth -
          Number.parseFloat(stil.paddingInlineStart) -
          Number.parseFloat(stil.paddingInlineEnd);
        return [...feld.options]
          .map((option) => option.text)
          .filter((text) => stift.measureText(text).width > platz);
      });
      expect(abgeschnitten).toEqual([]);
    });
  });
