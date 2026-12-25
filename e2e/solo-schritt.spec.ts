import { expect, type Locator, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (k: string) => de[k] ?? k;
const FREELANCER = { beschaeftigte: false, schichten: false, kunden: true, stempelort: false };
const PZ = "/api/v1/projektzeit";

/** The width of a link and of its text */
const breiten = (link: Locator) =>
  link.evaluate((element) => {
    const text = document.createRange();
    text.selectNodeContents(element);
    return [element.getBoundingClientRect().width, text.getBoundingClientRect().width] as const;
  });

test("Heute leads a new business of one on to its first activity, then the stopwatch starts @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  const { kundeId } = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  await senden(page, "POST", `${PZ}/projekte`, { kundeId, name: "Website" });
  await page.goto("/");
  await page.getByRole("link", { name: t("taetigkeit_anlegen") }).click();
  await page.getByRole("button", { name: t("taetigkeit_anlegen") }).click();
  const dialog = page.getByRole("dialog", { name: t("taetigkeit_anlegen") });
  await dialog.getByLabel(t("taetigkeit_name")).fill("Design");
  await dialog.getByRole("button", { name: t("taetigkeit_anlegen") }).click();
  await expect(dialog).toHaveCount(0);
  await page.goto("/");
  await page.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(page.getByTestId("stoppuhr-karte")).toContainText("Design");
  await expect(page.getByRole("link", { name: t("taetigkeit_anlegen") })).toHaveCount(0);
});

test("the next step is a button of its text, not a bar of the whole width @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  const link = page.getByRole("link", { name: t("kunde_erster") });
  await expect(link).toBeVisible();
  const [breite, text] = await breiten(link);
  // the padding on both sides and the border
  expect(breite).toBeLessThanOrEqual(text + 40);
});

test("order and activity stand on one line while no activity can be chosen", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  await expect(page.getByText(t("taetigkeit_keine"))).toBeVisible();
  const auftrag = await page.getByLabel(t("stoppuhr_auftrag"), { exact: true }).boundingBox();
  const taetigkeit = await page.getByLabel(t("stoppuhr_taetigkeit"), { exact: true }).boundingBox();
  expect(auftrag?.y).toBe(taetigkeit?.y);
});
