import { expect, type Page, test } from "@playwright/test";
import { weberMitSandra } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

// An answer from before a stamp that arrives after it: neither the day shown nor the one kept on
// the device may go back to it
test.use({ locale: "de" });
const de = messagesOf("de");
const knopf = (page: Page, key: string) =>
  page.getByRole("button", { name: de[key] ?? key, exact: true });
const TAG = (url: URL) => url.pathname === "/api/v1/arbeitszeit/tag";
const warte = (ms: number) => new Promise((fertig) => setTimeout(fertig, ms));

test("an answer from before a stamp does not take the stamp away for good", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const anfragen: string[] = [];
  await page.route(TAG, async (route) => {
    anfragen.push(route.request().url());
    if (anfragen.length === 1) {
      // the day before the stamp, on its way for 9 seconds
      const antwort = await route.fetch();
      await warte(9_000);
      return route.fulfill({ response: antwort });
    }
    if (anfragen.length === 2) {
      // the load after the stamp finds no network in the end
      await warte(7_000);
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });
  await page.reload();
  await expect(knopf(page, "stempeln_kommen")).toBeVisible({ timeout: 9_000 });
  await knopf(page, "stempeln_kommen").click();
  await expect.poll(() => anfragen.length, { timeout: 35_000 }).toBeGreaterThan(2);
  await expect(knopf(page, "stempeln_pause_starten")).toBeVisible();
});

test("an older answer does not overwrite the newer day kept on the device", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const anfragen: string[] = [];
  const spaet = Promise.withResolvers<void>();
  await page.route(TAG, async (route) => {
    anfragen.push(route.request().url());
    const erste = anfragen.length === 1;
    const antwort = await route.fetch();
    if (erste) await spaet.promise;
    return route.fulfill({ response: antwort });
  });
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );
  await expect.poll(() => anfragen.length).toBe(1);
  await warte(300);
  await knopf(page, "stempeln_kommen").click();
  await expect(knopf(page, "stempeln_pause_starten")).toBeVisible();
  spaet.resolve();
  await page.waitForLoadState("networkidle");
  await warte(500);
  await expect(knopf(page, "stempeln_pause_starten")).toBeVisible();
  await page.unrouteAll();
  await page.route("**/api/v1/arbeitszeit/**", (route) => route.abort("internetdisconnected"));
  await page.reload();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
});
