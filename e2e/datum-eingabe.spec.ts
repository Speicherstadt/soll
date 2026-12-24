import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

/* What a date field hands on (#216): never silently another day than the one standing in it */

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

const tippen = async (page: Page, label: string, text: string) => {
  const feld = page.getByLabel(label, { exact: true });
  await feld.click();
  await feld.press("ControlOrMeta+a");
  await feld.pressSequentially(text);
  return feld;
};

test("Zeiten: a short year, left with Tab, does not open today instead", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  const feld = await tippen(page, t("zeiten_datum"), "03.03.26");
  await feld.press("Tab");
  // the field goes back to the day whose times are on screen
  await expect(feld).toHaveValue("2026-05-12");
  await expect(page).toHaveURL(/datum=2026-05-12/);
});

test("Heute: a short year, left with Tab, keeps the stopwatch and its date field", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/");
  const heute = await page.getByLabel(t("stoppuhr_tag"), { exact: true }).inputValue();
  const anfragen: string[] = [];
  page.on(
    "request",
    (r) => void (/03\.03/.test(decodeURIComponent(r.url())) && anfragen.push(r.url())),
  );
  const feld = await tippen(page, t("stoppuhr_tag"), "03.03.26");
  await feld.press("Tab");
  await expect(feld).toHaveValue(heute);
  expect(anfragen).toEqual([]);
});

test("Heute: a day cleared key by key and typed again is not mixed with today", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/");
  const feld = page.getByLabel(t("stoppuhr_tag"), { exact: true });
  await feld.fill("2026-05-12");
  const heute = page.waitForResponse(
    (r) => /projektzeit/.test(r.url()) && !/2026-05-12/.test(r.url()),
  );
  await feld.press("ControlOrMeta+a");
  await feld.press("Backspace");
  await heute;
  await feld.pressSequentially("24.12.2026", { delay: 60 });
  await expect(feld).toHaveValue("24.12.2026");
  await feld.press("Tab");
  await expect(feld).toHaveValue("2026-12-24");
});

test("a form sent while the field still has the focus gets YYYY-MM-DD", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/abwesenheiten");
  await tippen(page, t("abw_von"), "04.03.2027");
  await tippen(page, t("abw_bis"), "05.03.2027");
  const antrag = page.waitForRequest("**/abwesenheiten/antrag");
  await page
    .getByRole("main")
    .getByRole("button", { name: t("abw_antrag_titel") })
    .evaluate((el) => (el as HTMLButtonElement).click());
  expect((await antrag).postDataJSON()).toMatchObject({ von: "2027-03-04", bis: "2027-03-05" });
});

test("Zeiten: the next day chosen while the field has the focus stays", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  const feld = await tippen(page, t("zeiten_datum"), "24.12.2026");
  await expect(page).toHaveURL(/datum=2026-12-24/);
  await page
    .getByRole("button", { name: t("zeiten_folgetag") })
    .evaluate((el) => (el as HTMLButtonElement).click());
  await expect(page).toHaveURL(/datum=2026-12-25/);
  // the text typed before gives way to the day chosen, and leaving the field changes nothing
  await expect(feld).toHaveValue("2026-12-25");
  await feld.blur();
  await expect(feld).toHaveValue("2026-12-25");
  await expect(page).toHaveURL(/datum=2026-12-25/);
});

const langsam = (page: Page) =>
  page.route(/arbeitszeit\/tag/, async (route) => {
    await new Promise((fertig) => setTimeout(fertig, 1500));
    await route.continue().catch(() => undefined);
  });

test("Zeiten: the next day follows the typed one, also while its times still load", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  await expect(page.getByRole("region", { name: t("befunde_titel") })).toBeVisible();
  await langsam(page);
  await tippen(page, t("zeiten_datum"), "24.12.2026");
  await expect(page).toHaveURL(/datum=2026-12-24/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: t("zeiten_folgetag") }).click();
  await expect(page).toHaveURL(/datum=2026-12-25/);
});

test("Zeiten: two steps to the next day while the first still loads", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  await expect(page.getByRole("region", { name: t("befunde_titel") })).toBeVisible();
  await langsam(page);
  const weiter = page.getByRole("button", { name: t("zeiten_folgetag") });
  await weiter.click();
  await expect(page).toHaveURL(/datum=2026-05-13/);
  await weiter.click();
  await expect(page).toHaveURL(/datum=2026-05-14/);
});

test("Dienstplan: a shift is never saved on a day that no longer stands in the field @phone", async ({
  page,
  isMobile,
}) => {
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Elbe", land: "HH" });
  await page.goto("/dienstplan");
  const hinzufuegen = page.getByRole("button", { name: t("plan_hinzufuegen"), exact: true });
  await (isMobile ? hinzufuegen : page.locator("[data-zelle] button").first()).click();
  const dialog = page.getByRole("dialog");
  const feld = dialog.getByLabel(t("plan_tag"), { exact: true });
  for (const [text, tag] of [
    ["03.03.27", "03.03.27"],
    ["", ""],
    ["03.03.2027", "2027-03-03"],
  ] as const) {
    await feld.click();
    await feld.press("ControlOrMeta+a");
    await feld.press("Backspace");
    await feld.pressSequentially(text);
    const anfrage = page.waitForRequest((r) => r.method() === "POST" && /schicht/.test(r.url()));
    await dialog
      .getByRole("button", { name: t("plan_speichern") })
      .evaluate((el) => (el as HTMLButtonElement).click());
    expect((await anfrage).postDataJSON().tag).toBe(tag);
    // the server refuses what is no day
    if (tag !== "2027-03-03")
      await expect(dialog.getByRole("alert")).toContainText(t("plan_fehler_eingabe"));
  }
  await expect(dialog).toBeHidden();
});

test("a day that does not exist stays as typed and is refused @phone", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/abwesenheiten");
  for (const text of ["2026-02-30", "30.02.2026"]) {
    const feld = await tippen(page, t("abw_von"), text);
    await feld.press("Tab");
    await expect(feld).toHaveValue(text);
    expect(await feld.evaluate((el) => (el as HTMLInputElement).checkValidity())).toBe(false);
    await expect(page.getByText("02.03.2026", { exact: true })).toHaveCount(0);
  }
});

test("Prüfexport: no download while a day of the period is half typed", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/export");
  const csv = page.getByRole("link", { name: t("pruefexport_csv") });
  await expect(csv).toBeVisible();
  await tippen(page, t("pruefexport_von"), "01.10.202");
  await expect(csv).toHaveCount(0);
  await expect(page.getByText(t("pruefexport_fehler_zeitraum"))).toBeVisible();
});
