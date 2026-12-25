import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  ALLE_MODULE,
  betriebAnlegen,
  einladungAnnehmen,
  senden,
  zweiterBrowser,
} from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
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
