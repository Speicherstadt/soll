import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, type TestInfo, test } from "@playwright/test";
import {
  ALLE_MODULE,
  betriebAnlegen,
  einladungAnnehmen,
  senden,
  zweiterBrowser,
} from "./betrieb.ts";
import { locales, messagesOf } from "./locales.ts";
import { thema, uebergaengeFertig } from "./thema.ts";

// An owner who does not stamp (#141): Einstellungen › Personen, and Heute without the stamp card
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, name = "") => (de[key] ?? key).replace("{name}", name);

const axe = async (page: Page) => {
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations, farben).toEqual([]);
  }
};

const knopf = (page: Page, key: string) => page.getByRole("button", { name: t(key), exact: true });

/** Opens the dialog of a person under Einstellungen › Personen */
const person = async (page: Page, name: string) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_personen") }).click();
  await page.getByRole("button", { name: t("person_bearbeiten_fuer", name), exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await uebergaengeFertig(page);
  return dialog;
};

/** Marks the signed-in owner through the API */
const markieren = async (page: Page) => {
  const { nutzerId } = await (await page.request.get("/api/v1/betrieb")).json();
  const antwort = await page.request.put(`/api/v1/mitglieder/${nutzerId}/stempelausnahme`, {
    headers: { origin: "http://localhost:5178" },
  });
  expect(antwort.status()).toBe(204);
};

test("an owner marks themselves: the stopwatch instead of the stamp card, and back @phone", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();

  const dialog = await person(page, "Jonas Weber");
  await expect(dialog).toContainText(t("person_stempelt_nicht_grenze"));
  await axe(page);
  await knopf(page, "person_stempelt_nicht_setzen").click();

  // their own session changed: the app starts again on Heute
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: t("stoppuhr_titel") })).toBeVisible();
  await expect(knopf(page, "stempeln_kommen")).toHaveCount(0);
  await expect(page.getByText(t("soll_nicht_hinterlegt_text"))).toHaveCount(0);
  await axe(page);

  const wieder = await person(page, "Jonas Weber");
  await expect(page.getByRole("table", { includeHidden: true }).first()).toContainText(
    t("person_stempelt_nicht"),
  );
  await expect(wieder).toContainText(/Stempelt nicht seit/);
  await knopf(page, "person_stempelt_nicht_beenden").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
});

test("without project time Heute says so, and an open shift can still be ended @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, { ...ALLE_MODULE, kunden: false });
  await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen", { art: "kommen" });
  await markieren(page);

  await page.goto("/");
  await expect(page.getByText(t("heute_stempelt_nicht"))).toBeVisible();
  await expect(page.getByText(t("soll_nicht_hinterlegt_text"))).toHaveCount(0);
  await knopf(page, "stempeln_gehen").click();
  await expect(knopf(page, "stempeln_gehen")).toHaveCount(0);
  await expect(knopf(page, "stempeln_kommen")).toHaveCount(0);
  await axe(page);

  await page
    .getByRole("main")
    .getByRole("link", { name: t("nav_zeiten"), exact: true })
    .click();
  await expect(page).toHaveURL(/\/zeiten/);
});

test("stamps still waiting on the phone go out although the card is gone @phone", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/");
  await page.route("**/api/v1/arbeitszeit/stempelungen**", (route) => route.abort());
  await knopf(page, "stempeln_kommen").click();
  await expect(knopf(page, "stempeln_gehen")).toBeVisible();
  await markieren(page);
  await page.unroute("**/api/v1/arbeitszeit/stempelungen**");
  await page.reload();
  await expect
    .poll(async () => {
      const tag = await (await page.request.get("/api/v1/arbeitszeit/tag")).json();
      return tag.stempelungen.map((s: { art: string; offline: boolean }) => [s.art, s.offline]);
    })
    .toEqual([["kommen", true]]);
  await expect(knopf(page, "stempeln_gehen")).toBeVisible();
});

test("is not offered for anyone but an owner @phone", async ({ page, browser }, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");
  const dialog = await person(page, "Sandra");
  await expect(dialog.getByLabel(t("person_rolle"))).toBeVisible();
  await expect(dialog).not.toContainText(t("person_stempelt_nicht"));
});

/** Karin, a second owner marked as not stamping, on Heute in an app of her own */
const karinAufHeute = async (page: Page, browser: Browser, info: TestInfo) => {
  await betriebAnlegen(page);
  const karin = await zweiterBrowser(browser, info);
  const nutzerId = await einladungAnnehmen(page, karin, "Karin", "inhaber");
  const kopf = { headers: { origin: "http://localhost:5178" } };
  const pfad = `/api/v1/mitglieder/${nutzerId}`;
  expect((await page.request.put(`${pfad}/stempelausnahme`, kopf)).status()).toBe(204);
  await karin.goto("/");
  await expect(karin.getByRole("heading", { name: t("stoppuhr_titel") })).toBeVisible();
  await expect(knopf(karin, "stempeln_kommen")).toHaveCount(0);
  const wirdMitarbeiter = async () => {
    const antwort = await page.request.put(`${pfad}/rolle`, {
      ...kopf,
      data: { rolle: "mitarbeiter" },
    });
    expect(antwort.status()).toBe(204);
  };
  return { karin, wirdMitarbeiter };
};

test("a former owner gets the stamp card back on opening Heute, without a reload @phone", async ({
  page,
  browser,
}, info) => {
  const { karin, wirdMitarbeiter } = await karinAufHeute(page, browser, info);
  await karin
    .getByRole("link", { name: t("nav_zeiten"), exact: true })
    .first()
    .click();
  await expect(karin).toHaveURL(/\/zeiten/);
  await wirdMitarbeiter();
  await karin
    .getByRole("link", { name: t("nav_heute"), exact: true })
    .first()
    .click();
  await expect(knopf(karin, "stempeln_kommen")).toBeVisible();
});

test("a former owner gets the stamp card back on return to the app and with the network back @phone", async ({
  page,
  browser,
}, info) => {
  const { karin, wirdMitarbeiter } = await karinAufHeute(page, browser, info);
  await wirdMitarbeiter();
  // no network: Heute stays as the device last knew it
  await karin.route("**/api/v1/betrieb", (route) => route.abort());
  const gescheitert = karin.waitForEvent("requestfailed");
  await karin.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await gescheitert;
  await expect(karin.getByRole("heading", { name: t("stoppuhr_titel") })).toBeVisible();
  await expect(knopf(karin, "stempeln_kommen")).toHaveCount(0);
  await karin.unroute("**/api/v1/betrieb");
  await karin.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(knopf(karin, "stempeln_kommen")).toBeVisible();
});

for (const lang of locales) {
  test.describe(`at 320 px in ${lang}`, () => {
    test.use({ locale: lang, viewport: { width: 320, height: 700 } });
    test("the dialog of an owner scrolls in one direction only (WCAG 1.4.10)", async ({ page }) => {
      const texte = messagesOf(lang);
      await betriebAnlegen(page);
      const breite = async () => {
        await page.goto("/einstellungen");
        await page.getByRole("tab", { name: texte.einstellungen_tab_personen ?? "" }).click();
        const name = (texte.person_bearbeiten_fuer ?? "").replace("{name}", "Jonas Weber");
        await page.getByRole("button", { name }).click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        return dialog.evaluate((e) => e.scrollWidth - e.clientWidth);
      };
      expect(await breite()).toBe(0);
      await markieren(page);
      expect(await breite()).toBe(0);
    });
  });
}

/** Seen without scrolling: on the first screen and above the tab bar (as in heute-handy.spec.ts) */
const gehenOhneScrollen = async (page: Page) => {
  await page.goto("/");
  const gehen = knopf(page, "stempeln_gehen");
  await expect(gehen).toBeVisible();
  await expect(page.getByRole("heading", { name: t("stoppuhr_titel"), exact: true })).toBeVisible();
  const leiste = page.getByRole("navigation", { name: t("nav_bereiche") });
  const [taste, unten] = await Promise.all([gehen.boundingBox(), leiste.boundingBox()]);
  return (taste?.y ?? 0) + (taste?.height ?? 0) <= (unten?.y ?? 0);
};

test("Gehen of an open shift is on the first screen, marked or not @phone", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "the first screen of a phone");
  await page.setViewportSize({ width: 412, height: 915 });
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen", { art: "kommen" });
  expect(await gehenOhneScrollen(page), "an owner who stamps").toBe(true);

  await markieren(page);
  expect(await gehenOhneScrollen(page), "an owner marked as not stamping").toBe(true);
});
