import { expect, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { ab, betriebMitPlan, planen } from "./plan.ts";

test.use({ locale: "de", viewport: { width: 1440, height: 1000 } });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

test("Dienstplan switches cleanly between Day, Week, Month and TV Fullscreen modes", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Elbe", land: "HH" });
  await page.goto("/dienstplan");

  const ansicht = page.getByRole("group", { name: t("plan_ansicht") });
  await expect(ansicht).toBeVisible();

  // Switch to Day timeline view
  await ansicht.getByRole("button", { name: t("plan_ansicht_tag"), exact: true }).click();
  await expect(page.getByText("06:00")).toBeVisible();

  // Switch to Month calendar view with Person filter
  await ansicht.getByRole("button", { name: t("plan_ansicht_monat"), exact: true }).click();
  await expect(page.getByLabel(t("plan_filter_person"))).toBeVisible();

  // Switch back to Week and enter/exit TV Fullscreen via Escape
  await ansicht.getByRole("button", { name: t("plan_ansicht_woche"), exact: true }).click();
  await page.getByRole("button", { name: t("plan_vollbild"), exact: true }).click();
  await expect(page.getByRole("button", { name: t("plan_vollbild_beenden") })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: t("plan_vollbild"), exact: true })).toBeVisible();
});

test("Dienstplan prints visibly with dark ink even from dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Elbe", land: "HH" });
  await page.goto("/dienstplan");
  await expect(page.locator("main table")).toBeVisible();

  await page.setViewportSize({ width: 700, height: 1000 });
  await page.emulateMedia({ media: "print" });
  const printState = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const tbl = document.querySelector("main table");
    return {
      h1Visibility: h1 ? getComputedStyle(h1).visibility : null,
      h1Color: h1 ? getComputedStyle(h1).color : null,
      tblVisibility: tbl ? getComputedStyle(tbl).visibility : null,
      tblDisplay: tbl ? getComputedStyle(tbl).display : null,
    };
  });
  expect(printState.h1Visibility).toBe("visible");
  expect(printState.tblVisibility).toBe("visible");
  expect(printState.tblDisplay).toBe("table");
  expect(printState.h1Color).toBe("rgb(9, 9, 11)");
});

// tdd-review: body:has([data-druck]) matches the closed <dialog> of AusweisDialog on /einstellungen
test("Terminal settings page prints visibly when the QR card dialog is closed", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_terminal") }).click();
  await expect(page.getByRole("heading", { name: t("terminal_personen_titel") })).toBeVisible();

  await page.emulateMedia({ media: "print" });
  const closedState = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    return {
      h1Visibility: h1 ? getComputedStyle(h1).visibility : null,
    };
  });
  expect(closedState.h1Visibility).toBe("visible");

  await page.emulateMedia({ media: "screen" });
  await page
    .getByRole("button", {
      name: t("terminal_qr_ausstellen_name").replace("{name}", "Jonas Weber"),
    })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.emulateMedia({ media: "print" });
  const openState = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const card = document.querySelector("[data-druck]");
    return {
      h1Visibility: h1 ? getComputedStyle(h1).visibility : null,
      cardVisibility: card ? getComputedStyle(card).visibility : null,
    };
  });
  expect(openState.h1Visibility).toBe("hidden");
  expect(openState.cardVisibility).toBe("visible");
});

test("the bar of a shift from 08:00 starts below the label 08:00 from right to left", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.setItem("PARAGLIDE_LOCALE", "ar"));
  const ort = await betriebMitPlan(page);
  await planen(page, ort, "2026-12-22", "08:00", "14:00");
  await page.goto("/dienstplan?tag=2026-12-22");
  await page
    .getByRole("button", { name: messagesOf("ar").plan_ansicht_tag ?? "", exact: true })
    .click();
  const kopf = await page.getByText("08:00", { exact: true }).boundingBox();
  const balken = await page.getByRole("button", { name: /08:00–14:00/ }).boundingBox();
  const rechts = (k: typeof kopf) => (k ? k.x + k.width : 0);
  expect(Math.abs(rechts(kopf) - rechts(balken))).toBeLessThan(20);
});

test("the month names a week that did not load", async ({ page }) => {
  await betriebMitPlan(page);
  // the week shown loads, the one after it does not
  await page.route(
    (url) => url.pathname === "/api/v1/dienstplan/woche" && url.searchParams.get("tag") === ab(7),
    (route) => route.fulfill({ status: 500, json: { fehler: "intern" } }),
  );
  await page.goto(`/dienstplan?tag=${ab(3)}`);
  await page.getByRole("button", { name: t("plan_ansicht_monat"), exact: true }).click();
  await expect(page.getByLabel(t("plan_filter_person"))).toBeVisible();
  // the month of that Thursday may end before the week after it; the next month then has it
  if (ab(3).slice(0, 7) !== ab(7).slice(0, 7))
    await page.getByRole("button", { name: t("plan_naechster_monat") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("laden_fehler"));
  // its seven days say so themselves, or they would look like days off
  await expect(page.getByText(t("plan_nicht_geladen"), { exact: true })).toHaveCount(7);
});
