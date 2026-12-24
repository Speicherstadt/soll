import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { senden } from "./betrieb.ts";
import { betriebMitPlan, planen, t } from "./plan.ts";

/* The holidays at the site of the plan, by name in every view and in print (#215) */

test.use({ locale: "de" });

const ansicht = (page: Page, name: "tag" | "woche" | "monat") =>
  page
    .getByRole("group", { name: t("plan_ansicht"), exact: true })
    .getByRole("button", { name: t(`plan_ansicht_${name}`), exact: true })
    .click();

const axe = async (page: Page) =>
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);

/** No name reaches past its cell: the day head of the week, the cell of the month */
const passt = async (page: Page, name: string) => {
  const ragtHeraus = await page.locator("bdi", { hasText: name }).evaluateAll((namen) =>
    namen
      .filter((el) => el.getClientRects().length > 0)
      .some((el) => {
        const zelle = (el.closest("th") ?? el.parentElement?.parentElement) as HTMLElement;
        return (
          el.getBoundingClientRect().right > zelle.getBoundingClientRect().right + 0.5 ||
          zelle.scrollWidth > zelle.clientWidth
        );
      }),
  );
  expect(ragtHeraus).toBe(false);
};

test("Christmas stands by name in week, day, month, full screen and print", async ({ page }) => {
  const ort = await betriebMitPlan(page);
  await planen(page, ort, "2026-12-25", "08:00", "14:00");
  await page.goto("/dienstplan?tag=2026-12-25");
  const kopf = (tag: string) => page.getByRole("columnheader", { name: tag });
  await expect(kopf("Fr 25")).toContainText("1. Weihnachtstag");
  await expect(kopf("Sa 26")).toContainText("2. Weihnachtstag");
  await expect(kopf("Do 24").locator("bdi")).toHaveCount(0);
  await passt(page, "Weihnachtstag");
  await axe(page);

  await page.getByRole("button", { name: t("plan_vollbild"), exact: true }).click();
  await expect(kopf("Fr 25")).toContainText("1. Weihnachtstag");
  await page.keyboard.press("Escape");

  await page.emulateMedia({ media: "print" });
  await expect(kopf("Fr 25").locator("bdi")).toBeVisible();
  await passt(page, "Weihnachtstag");
  await page.emulateMedia({ media: "screen" });

  await ansicht(page, "tag");
  const tagKopf = page.locator("header", { hasText: "Freitag, 25. Dezember" });
  await expect(tagKopf).toContainText("1. Weihnachtstag");
  await page.emulateMedia({ media: "print" });
  await expect(tagKopf.locator("bdi")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await axe(page);

  await ansicht(page, "monat");
  await expect(page.locator("main bdi")).toHaveText([
    "1. Weihnachtstag",
    "2. Weihnachtstag",
    "Neujahr",
  ]);
  await axe(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("main bdi").first()).toBeVisible();
  await passt(page, "Weihnachtstag");
});

test("another site shows only the holidays of its Land", async ({ page }) => {
  await betriebMitPlan(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Isar", land: "BY" });
  await page.goto("/dienstplan?tag=2027-01-06");
  const mittwoch = page.getByRole("columnheader", { name: "Mi 6" });
  await expect(mittwoch).toBeVisible();
  await expect(mittwoch).not.toContainText("Heilige Drei Könige");
  await page.getByLabel(t("plan_standort"), { exact: true }).selectOption({ label: "Isar" });
  await expect(mittwoch).toContainText("Heilige Drei Könige");
});

test("a phone of 320 px names the holidays of the week and of the day @phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await betriebMitPlan(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Spree", land: "BE" });
  // Saturday, with the longest name there is
  await page.goto("/dienstplan?tag=2028-06-17");
  await page.getByLabel(t("plan_standort"), { exact: true }).selectOption({ label: "Spree" });
  const name = "75. Jahrestag des Aufstandes vom 17. Juni 1953";
  await expect(page.getByRole("heading", { name: "Samstag, 17. Juni" })).toBeVisible();
  await expect(page.locator("main bdi", { hasText: name }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Mo 12" }).click();
  await expect(page.getByText(/^Feiertage: 17\.6\./)).toContainText(name);
  await expect(page.locator("main bdi").filter({ visible: true })).toHaveCount(0);
  const breite = () => page.evaluate(() => document.documentElement.scrollWidth);
  expect(await breite()).toBeLessThanOrEqual(320);
  await axe(page);
  await ansicht(page, "monat");
  await expect(page.locator("main bdi", { hasText: name })).toBeAttached();
  await passt(page, name);
  expect(await breite()).toBeLessThanOrEqual(320);
});
