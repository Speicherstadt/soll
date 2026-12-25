import { expect, test } from "@playwright/test";
import { betriebAnlegen } from "./betrieb.ts";

test.use({ locale: "de" });

// The built app with its service worker, served by `vite preview` (playwright.config.ts, PREVIEW_PORT)
const preview = "http://localhost:5179";

test("the built app opens again without a network", async ({ page, context }) => {
  // signed in through the dev server; the session cookie holds for localhost on every port
  await betriebAnlegen(page);
  await page.goto(`${preview}/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("opens Heute without a network with the day last seen and stamps into the queue", async ({
  page,
  context,
}) => {
  await betriebAnlegen(page);
  await page.goto(`${preview}/`);
  const kommen = page.getByRole("button", { name: "Kommen", exact: true });
  // the day is loaded once with the network, and kept on the device
  await expect(kommen).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(kommen).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(kommen).toBeVisible();
  await kommen.click();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit \d\d:\d\d$/);
  await expect(page.getByTestId("wartend")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByTestId("wartend")).toBeHidden({ timeout: 40_000 });
  const tag = await (await page.request.get(`${preview}/api/v1/arbeitszeit/tag`)).json();
  expect(tag.stempelungen).toMatchObject([{ art: "kommen", offline: true, nummer: 1 }]);
});

test("opens Heute while the network hangs and stores every stamp at once", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto(`${preview}/`);
  const kommen = page.getByRole("button", { name: "Kommen", exact: true });
  const gehen = page.getByRole("button", { name: "Gehen", exact: true });
  await expect(kommen).toBeVisible();
  // a Wi-Fi without a way out: no call is ever answered
  await page.route("**/api/**", () => undefined);
  await page.reload();
  await expect(kommen).toBeVisible({ timeout: 20_000 });
  await kommen.click();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
  await gehen.click({ timeout: 10_000 });
  await expect(page.getByTestId("zustand")).not.toHaveText(/^Eingestempelt seit/);
  await page.unroute("**/api/**");
  await page.reload();
  await expect
    .poll(
      async () => {
        const tag = await (await page.request.get(`${preview}/api/v1/arbeitszeit/tag`)).json();
        return tag.stempelungen.map((s: { art: string }) => s.art);
      },
      { timeout: 40_000 },
    )
    .toEqual(["kommen", "gehen"]);
  await expect(page.getByTestId("wartend")).toBeHidden();
});

test("keeps an accepted stamp on the screen while the day loads slowly", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto(`${preview}/`);
  const kommen = page.getByRole("button", { name: "Kommen", exact: true });
  await expect(kommen).toBeVisible();
  const langsam = (muster: string, ms: number) =>
    page.route(muster, async (route) => {
      await new Promise((fertig) => setTimeout(fertig, ms));
      await route.continue().catch(() => undefined);
    });
  await langsam("**/api/v1/arbeitszeit/tag**", 6_000);
  await langsam("**/api/v1/arbeitszeit/stempelungen**", 2_000);
  const geladen = page.waitForResponse("**/api/v1/arbeitszeit/tag**");
  await kommen.click();
  await geladen;
  await expect(page.getByTestId("wartend")).toBeHidden();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
});
