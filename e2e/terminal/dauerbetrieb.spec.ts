import { expect, test } from "@playwright/test";
import { koppeln, pinSetzen, pinTippen, t, tabletOeffnen, weberMitTerminal } from "./kiosk.ts";

/* The kiosk open for weeks: what it does by itself while nobody tends it. Its clock is Playwright's. */

test.use({ locale: "de" });

declare global {
  interface Window {
    __kamera?: MediaStream;
    __geladen?: boolean;
  }
}

test("switches the camera off after a minute without a code @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const tablet = await tabletOeffnen(browser, test.info());
  await tablet.clock.install();
  await koppeln(jonas, tablet);
  await tablet.evaluate(() => {
    const oeffnen = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async (wunsch: MediaStreamConstraints) => {
        window.__kamera = await oeffnen(wunsch);
        return window.__kamera;
      },
    });
  });
  const kamera = () => tablet.evaluate(() => window.__kamera?.getTracks()[0]?.readyState);
  await tablet.getByRole("button", { name: t("kiosk_qr_zeigen") }).click();
  await expect.poll(kamera).toBe("live");
  await tablet.clock.runFor(30_000);
  await expect(tablet.locator("video")).toBeVisible();
  await tablet.clock.runFor(31_000);
  await expect(tablet.locator("video")).toBeHidden();
  await expect.poll(kamera).toBe("ended");
});

test("a state that never comes does not take a person from the camera @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const tablet = await tabletOeffnen(browser, test.info());
  await koppeln(jonas, tablet);
  // the tablet starts again, and the server is silent until the request is given up
  const aufgeben: (() => void)[] = [];
  await tablet.route(/\/api\/v1\/kiosk$/, async (route) => {
    await new Promise<void>((weiter) => aufgeben.push(weiter));
    await route.abort();
  });
  await tablet.reload();
  await tablet.getByRole("button", { name: t("kiosk_qr_zeigen") }).click();
  await expect(tablet.locator("video")).toBeVisible();
  await expect.poll(() => aufgeben.length).toBeGreaterThan(0);
  const gescheitert = tablet.waitForEvent("requestfailed");
  for (const weiter of aufgeben) weiter();
  await gescheitert;
  await tablet.waitForTimeout(500);
  await expect(tablet.locator("video")).toBeVisible();
  await tablet.getByRole("button", { name: t("abbrechen") }).click();
  await expect(tablet.getByTestId("netz")).toContainText(t("kiosk_netz_aus"));
});

test("says no network until the server answers again @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  await pinSetzen(jonas, "Sandra Kühn", "471100");
  const tablet = await tabletOeffnen(browser, test.info());
  await tablet.clock.install();
  await koppeln(jonas, tablet);
  // a proxy without its server answers every call
  await tablet.route("**/api/**", (route) =>
    route.fulfill({ status: 404, body: "404 page not found" }),
  );
  await pinTippen(tablet, "471100");
  const netz = tablet.getByTestId("netz");
  await expect(netz).toContainText(t("kiosk_netz_aus"));
  const gefragt = tablet.waitForResponse((antwort) => antwort.url().includes("/api/v1/kiosk"));
  await tablet.clock.runFor(31_000);
  await gefragt;
  await expect(netz).toContainText(t("kiosk_netz_aus"));
  await tablet.unroute("**/api/**");
  await tablet.clock.runFor(31_000);
  await expect(netz).toContainText(t("kiosk_netz_an"));
});

test("loads a new version only once nobody types a PIN @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const tablet = await tabletOeffnen(browser, test.info());
  await tablet.clock.install();
  await koppeln(jonas, tablet);
  const wechsel = () => navigator.serviceWorker.dispatchEvent(new Event("controllerchange"));
  // the first worker of the tablet replaces none
  await tablet.evaluate(wechsel);
  await tablet.evaluate(() => {
    window.__geladen = true;
  });
  await tablet.keyboard.press("4");
  await tablet.keyboard.press("7");
  await tablet.evaluate(wechsel);
  await tablet.clock.runFor(20_000);
  expect(await tablet.evaluate(() => window.__geladen)).toBe(true);
  // the digits were left behind
  const neu = tablet.waitForEvent("load");
  await tablet.clock.runFor(12_000).catch(() => undefined);
  await neu;
  expect(await tablet.evaluate(() => window.__geladen)).toBeUndefined();
});
