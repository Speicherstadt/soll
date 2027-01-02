import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;
const PZ = "/api/v1/projektzeit";

/** Weber Haustechnik with the stopwatch running on the order "Bad Elbhof" */
const laeuft = async (page: Page) => {
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const projekt = await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Bad Elbhof",
    farbe: "blau",
  });
  const auftrag = { projektId: projekt.projektId, taetigkeitId: "werkstatt" };
  await senden(page, "POST", `${PZ}/stoppuhr/start`, auftrag);
};

const leiste = (page: Page) => page.getByRole("region", { name: t("stoppuhr_leiste") });
const bereich = (page: Page, key: string) =>
  page.getByRole("navigation").getByRole("link", { name: t(key), exact: true });

test("without a network the bar goes on counting after two hours on Heute @phone", async ({
  page,
}) => {
  await page.clock.install({ time: Date.now() });
  await laeuft(page);
  await page.goto("/");
  await expect(page.getByTestId("stoppuhr-zeit")).toHaveText(/^0:0\d:\d{2}$/);
  // the cellar of a site: no network from here on. Cut before the clock moves: over midnight the page
  // loads the stopwatch again, and the server, whose clock has not moved, would set it back to 0
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.clock.fastForward("02:00:00");
  await expect(page.getByTestId("stoppuhr-zeit")).toHaveText(/^2:0\d:\d{2}$/);
  const gescheitert = page.waitForEvent("requestfailed", (a) => a.url().endsWith(`${PZ}/stoppuhr`));
  await bereich(page, "nav_projekte").or(bereich(page, "nav_mehr")).first().click();
  await gescheitert;
  await page.clock.runFor(3_000);
  await expect(leiste(page)).toContainText(/2:0\d:\d{2}/);
});

test("without a network Heute shows the running time the bar showed @phone", async ({ page }) => {
  await page.clock.install({ time: Date.now() });
  await laeuft(page);
  await page.goto("/projekte");
  await expect(leiste(page)).toContainText(/0:0\d:\d{2}/);
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.clock.fastForward("02:00:00");
  await expect(leiste(page)).toContainText(/2:0\d:\d{2}/);
  await leiste(page)
    .getByRole("link", { name: /Bad Elbhof/ })
    .click();
  await expect(page.getByTestId("stoppuhr-laufend")).toBeVisible();
  await page.clock.runFor(3_000);
  await expect(page.getByTestId("stoppuhr-zeit")).toHaveText(/^2:0\d:\d{2}$/);
});

test("a device clock 20 minutes ahead changes no time shown, without a network either @phone", async ({
  page,
}) => {
  await laeuft(page);
  await page.clock.install({ time: Date.now() + 20 * 60_000 });
  await page.goto("/");
  await expect(page.getByTestId("stoppuhr-laufend")).toBeVisible();
  await page.clock.runFor(3_000);
  await expect(page.getByTestId("stoppuhr-zeit")).toHaveText(/^0:0\d:\d{2}$/);
  await page.route("**/api/v1/**", (route) => route.abort());
  const gescheitert = page.waitForEvent("requestfailed", (a) => a.url().endsWith(`${PZ}/stoppuhr`));
  await bereich(page, "nav_projekte").or(bereich(page, "nav_mehr")).first().click();
  await gescheitert;
  await page.clock.runFor(3_000);
  await expect(leiste(page)).toContainText(/0:0\d:\d{2}/);
});

test("a stopwatch stopped on another device leaves the bar on Stoppen @phone", async ({ page }) => {
  await laeuft(page);
  await page.goto("/projekte");
  await expect(leiste(page)).toBeVisible();
  await senden(page, "POST", `${PZ}/stoppuhr/stopp`, {});
  await leiste(page)
    .getByRole("button", { name: t("stoppuhr_stoppen"), exact: true })
    .click();
  await expect(leiste(page)).toHaveCount(0);
  await expect(page.getByText(t("buchung_fehler_laeuft_nicht"))).toBeVisible();
});

test("the bar is not printed, like the tab bar @phone", async ({ page }) => {
  await laeuft(page);
  await page.goto("/dienstplan");
  await expect(leiste(page)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(leiste(page)).toBeHidden();
});

test("a long word in the order's name stays inside what the bar says after a stop", async ({
  page,
}) => {
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const { projektId } = await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Mehrfamilienhausfassadensanierung Elbhof",
    farbe: "blau",
  });
  await senden(page, "POST", `${PZ}/stoppuhr/start`, { projektId, taetigkeitId: "werkstatt" });
  await page.route(`**${PZ}/stoppuhr/stopp`, async (route) => {
    const antwort = await route.fetch();
    const beginn = Date.UTC(2026, 0, 5, 8);
    const beendet = { projektId, taetigkeitId: "werkstatt", beginn, ende: beginn + 5_100_000 };
    await route.fulfill({ response: antwort, json: { beendet } });
  });
  await page.goto("/projekte");
  await leiste(page)
    .getByRole("button", { name: t("stoppuhr_stoppen"), exact: true })
    .click();
  const meldung = page
    .locator('[aria-live="polite"] [data-stoppuhr-leiste]')
    .filter({ hasText: "1:25" });
  await expect(meldung).toBeVisible();
  const ueber = await meldung.evaluate((p) => p.scrollWidth - p.clientWidth);
  expect(ueber).toBe(0);
});
