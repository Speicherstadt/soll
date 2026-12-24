import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { ALLE_MODULE, betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { SEITEN } from "./seiten.ts";
import { thema } from "./thema.ts";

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
const stoppen = (page: Page) =>
  leiste(page).getByRole("button", { name: t("stoppuhr_stoppen"), exact: true });

test("the running stopwatch shows on every page but Heute, leads there and stops @phone", async ({
  page,
}) => {
  await laeuft(page);
  for (const { pfad } of SEITEN.filter((seite) => seite.pfad !== "/")) {
    await page.goto(pfad);
    await expect(leiste(page), pfad).toContainText("Bad Elbhof");
    await expect(leiste(page), pfad).toContainText(/0:0\d:\d{2}/);
  }
  // the seconds count, and nothing reads them out
  const zeit = leiste(page).getByText(/^0:0\d:\d{2}$/);
  const erste = await zeit.textContent();
  await expect(zeit).not.toHaveText(erste ?? "", { timeout: 5_000 });
  await expect(leiste(page).locator("[aria-live], [role=timer], [role=status]")).toHaveCount(0);
  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }

  await leiste(page)
    .getByRole("link", { name: /Bad Elbhof/ })
    .click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("stoppuhr-laufend")).toBeVisible();
  await expect(leiste(page)).toHaveCount(0);

  await page.goto("/projekte");
  const gestoppt = page.waitForResponse((antwort) =>
    antwort.url().endsWith(`${PZ}/stoppuhr/stopp`),
  );
  await stoppen(page).click();
  expect((await gestoppt).ok()).toBe(true);
  await expect(leiste(page)).toHaveCount(0);
  const { laufend } = await (await page.request.get(`${PZ}/stoppuhr`)).json();
  expect(laufend).toBeNull();
});

test("a refused stop is named beside the button @phone", async ({ page }) => {
  await laeuft(page);
  await page.route(`**${PZ}/stoppuhr/stopp`, (route) => route.abort());
  await page.goto("/zeiten");
  await stoppen(page).click();
  await expect(leiste(page).getByRole("alert")).toHaveText(t("fehler_netz"));
  await expect(stoppen(page)).toBeEnabled();
});

test("the time goes on right when loading it again fails", async ({ page }) => {
  await page.clock.install();
  await laeuft(page);
  await page.goto("/");
  await expect(page.getByTestId("stoppuhr-laufend")).toBeVisible();
  // without network for 40 minutes, then to another page, which asks again in vain
  await page.route(`**${PZ}/stoppuhr`, (route) => route.abort());
  await page.clock.fastForward("40:00");
  await page.locator('a[href="/zeiten"]:visible').first().click();
  await expect(leiste(page)).toContainText(/0:4\d:\d{2}/);
});

test("a stopwatch stopped on another device goes with a tap on Stoppen @phone", async ({
  page,
}) => {
  await laeuft(page);
  await page.goto("/zeiten");
  await expect(leiste(page)).toBeVisible();
  await senden(page, "POST", `${PZ}/stoppuhr/stopp`, {});
  await stoppen(page).click();
  await expect(leiste(page)).toHaveCount(0);
});

test("on a phone it covers no content and is reached by the thumb @phone", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "the bar above the tabs is for phones");
  await laeuft(page);
  await page.goto("/einstellungen");
  await expect(leiste(page)).toBeVisible();
  expect((await stoppen(page).boundingBox())?.height).toBeGreaterThanOrEqual(44);
  const abstand = () =>
    page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const letztes = document.querySelector("main")?.lastElementChild?.getBoundingClientRect();
      const balken = [...document.querySelectorAll("[data-stoppuhr-leiste]")]
        .map((element) => element.getBoundingClientRect())
        .find((kasten) => kasten.height > 0);
      return (balken?.top ?? 0) - (letztes?.bottom ?? 0);
    });
  expect(await abstand()).toBeGreaterThanOrEqual(0);
  // with the notice of a refusal it is higher
  await page.route(`**${PZ}/stoppuhr/stopp`, (route) => route.abort());
  await stoppen(page).click();
  await expect(leiste(page).getByRole("alert")).toHaveText(t("fehler_netz"));
  // 34 px more at the foot of an iPhone
  expect(await abstand()).toBeGreaterThanOrEqual(34);
});

test("keeps to the edges from right to left @phone", async ({ page }) => {
  await laeuft(page);
  await page.addInitScript(() => localStorage.setItem("PARAGLIDE_LOCALE", "ar"));
  await page.goto("/zeiten");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const balken = page.getByRole("region", { name: messagesOf("ar").stoppuhr_leiste ?? "" });
  await expect(balken).toBeVisible();
  const knopf = await balken.getByRole("button").boundingBox();
  const zeit = await balken.getByText(/^0:0\d:\d{2}$/).boundingBox();
  expect(knopf?.x ?? 0).toBeLessThan(zeit?.x ?? 0);
});

test("nothing shows and no second ticks while none runs or without project time @phone", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const setzen = window.setInterval.bind(window);
    const takte: number[] = [];
    window.setInterval = ((funktion: TimerHandler, ms?: number, ...rest: unknown[]) => {
      if (ms === 1_000) takte.push(ms);
      return setzen(funktion, ms, ...rest);
    }) as typeof window.setInterval;
    Object.assign(window, { sekundenTakte: takte });
  });
  await betriebAnlegen(page);
  const gelesen = page.waitForResponse((antwort) => antwort.url().endsWith(`${PZ}/stoppuhr`));
  await page.goto("/zeiten");
  await gelesen;
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(leiste(page)).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as unknown as { sekundenTakte: number[] }).sekundenTakte),
  ).toEqual([]);

  // a business without project time is not even asked
  await betriebAnlegen(page, { ...ALLE_MODULE, kunden: false });
  const anfragen: string[] = [];
  page.on("request", (anfrage) => anfragen.push(new URL(anfrage.url()).pathname));
  await page.goto("/zeiten");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(leiste(page)).toHaveCount(0);
  expect(anfragen).not.toContain(`${PZ}/stoppuhr`);
});
