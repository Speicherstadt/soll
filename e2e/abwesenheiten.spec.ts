import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, heuteImDienst, senden, weberMitSandra } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

/** A day some weeks ahead in Berlin, as YYYY-MM-DD */
const inTagen = (tage: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    Date.now() + tage * 86_400_000,
  );

/** Sandra asks for leave in three weeks, in the card „Urlaub beantragen“ */
const beantragen = async (sandra: Page) => {
  await sandra.goto("/abwesenheiten");
  const karte = sandra.getByRole("region", { name: t("abw_antrag_titel") });
  await karte.getByLabel(t("abw_von"), { exact: true }).fill(inTagen(21));
  await karte.getByLabel(t("abw_bis"), { exact: true }).fill(inTagen(23));
  await karte.getByLabel(t("abw_letzter_halb")).check();
  await karte.getByRole("button", { name: t("abw_antrag_titel") }).click();
  // "Antrag gesendet: 2,5 Tage. …": the days it takes, without weekends and holidays
  await expect(sandra.getByRole("status")).toContainText(
    t("abw_antrag_gesendet_tage").split(":")[0] ?? "",
  );
  const meine = sandra.getByRole("region", { name: t("abw_meine_titel") });
  await expect(meine).toContainText(t("abw_status_beantragt"));
  return meine;
};

test("Sandra asks for leave and the owner approves it @phone", async ({ page, browser }) => {
  const { jonas } = await weberMitSandra(page, browser, test.info());
  const meine = await beantragen(page);

  await jonas.goto("/abwesenheiten");
  const offen = jonas.getByRole("region", { name: t("abw_offen_titel") });
  await expect(offen).toContainText("Sandra Kühn");
  await offen.getByRole("button", { name: t("abw_freigeben") }).click();
  await expect(jonas.getByRole("status")).toHaveText(
    t("abw_freigegeben").replace("{name}", "Sandra Kühn"),
  );
  await expect(offen).toContainText(t("abw_offen_keine"));
  await expect(jonas.getByRole("region", { name: t("abw_team_titel") })).toContainText(
    `Sandra Kühn · ${t("abw_art_abwesend")}`,
  );

  await page.reload();
  await expect(meine).toContainText(t("abw_status_genehmigt"));
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test("the owner declines a request with a reason, Sandra sees it", async ({ page, browser }) => {
  const { jonas } = await weberMitSandra(page, browser, test.info());
  const meine = await beantragen(page);

  await jonas.goto("/abwesenheiten");
  // a request of his own the server refuses leaves an error on the page (last day before the first)
  const antrag = jonas.getByRole("region", { name: t("abw_antrag_titel") });
  await antrag.getByLabel(t("abw_von"), { exact: true }).fill(inTagen(30));
  await antrag.getByLabel(t("abw_bis"), { exact: true }).fill(inTagen(29));
  await antrag.getByRole("button", { name: t("abw_antrag_titel") }).click();
  await expect(jonas.locator("main p[role=alert]")).toHaveCount(1);
  const offen = jonas.getByRole("region", { name: t("abw_offen_titel") });
  await offen.getByRole("button", { name: t("abw_ablehnen") }).click();
  const dialog = jonas.getByRole("dialog", { name: t("abw_ablehnen_titel") });
  await dialog.getByRole("button", { name: t("abw_ablehnen") }).click();
  await expect(dialog.getByRole("alert")).toHaveText(t("monat_fehler_grund"));
  await dialog.getByLabel(t("korrektur_grund")).fill("zu wenig Besetzung");
  await dialog.getByRole("button", { name: t("abw_ablehnen") }).click();
  await expect(dialog).toBeHidden();
  await expect(offen).toContainText(t("abw_offen_keine"));
  // the step went through, so the error of the step before is gone, as after any other step
  await expect(jonas.locator("main p[role=alert]")).toHaveCount(0);

  await page.reload();
  await expect(meine).toContainText(t("abw_status_abgelehnt"));
  await expect(meine).toContainText("Grund: zu wenig Besetzung");
});

test("Sandra reports sick; the team sees only „abwesend“, the owner the eAU to fetch @phone", async ({
  page,
  browser,
}) => {
  const { jonas, nutzerId } = await weberMitSandra(page, browser, test.info());
  await heuteImDienst(jonas, nutzerId);
  // the business wants the certificate from the first day (§ 5 Abs. 1 Satz 3 EntgFG)
  await senden(jonas, "PUT", "/api/v1/arbeitszeit/abwesenheiten/einstellungen", {
    bescheinigungAbTag: 1,
  });

  await page.goto("/abwesenheiten");
  const krank = page.getByRole("region", { name: t("abw_krank_titel") });
  await expect(krank).toContainText(t("abw_krank_text"));
  await krank.getByRole("button", { name: t("abw_krank_melden") }).click();
  await expect(page.getByRole("status")).toHaveText(t("abw_krank_gemeldet"));
  await expect(krank).toContainText(t("abw_frist_heute"));

  await jonas.goto("/abwesenheiten");
  const team = jonas.getByRole("region", { name: t("abw_team_titel") });
  await expect(team).toContainText(`Sandra Kühn · ${t("abw_art_abwesend")}`);
  await expect(team).not.toContainText(t("abw_art_krank"));
  await expect(jonas.getByRole("region", { name: t("abw_erinnerungen_titel") })).toContainText(
    "Sandra Kühn",
  );

  // Sandra marks the certificate as there: an eAU, no file
  await krank.getByLabel(t("abw_bescheinigung"), { exact: true }).selectOption({
    label: t("abw_bescheinigung_eau"),
  });
  await expect(krank).toContainText(t("abw_frist_liegt_vor"));
  await jonas.reload();
  await expect(jonas.getByRole("region", { name: t("abw_team_titel") })).toBeVisible();
  await expect(jonas.getByRole("region", { name: t("abw_erinnerungen_titel") })).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test("after a child was reported sick the form reports oneself again, as it shows", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/abwesenheiten");
  const karte = page.getByRole("region", { name: t("abw_krank_titel") });
  await karte.getByLabel(t("abw_krank_kind")).check();
  await karte.getByRole("button", { name: t("abw_krank_melden") }).click();
  await expect(page.getByRole("status").filter({ hasText: t("abw_krank_gemeldet") })).toBeVisible();
  await expect(karte.getByLabel(t("abw_krank_ich"), { exact: true })).toBeChecked();
  await expect(karte.getByLabel(t("abw_kind"), { exact: true })).toHaveCount(0);
  const anfrage = page.waitForRequest((r) => r.url().endsWith("/krank"));
  await karte.getByRole("button", { name: t("abw_krank_melden") }).click();
  expect((await anfrage).postDataJSON()).toMatchObject({ art: "krank", kind: null });
});

test("a refused report of a sick child keeps the form as filled in", async ({ page, browser }) => {
  await weberMitSandra(page, browser, test.info());
  await page.route("**/abwesenheiten/krank", (route) =>
    route.fulfill({ status: 500, json: { fehler: "intern" } }),
  );
  await page.goto("/abwesenheiten");
  const karte = page.getByRole("region", { name: t("abw_krank_titel") });
  await karte.getByLabel(t("abw_krank_kind")).check();
  await karte.getByLabel(t("abw_kind"), { exact: true }).selectOption("2");
  await karte.getByRole("button", { name: t("abw_krank_melden") }).click();
  await expect(page.getByRole("alert").filter({ hasText: t("fehler_speichern") })).toBeVisible();
  await expect(karte.getByLabel(t("abw_krank_kind"))).toBeChecked();
  await expect(karte.getByLabel(t("abw_kind"), { exact: true })).toHaveValue("2");
});

test("a refused choice springs back: the certificate and the day it is due", async ({ page }) => {
  await betriebAnlegen(page);
  const ablehnen = (pfad: string) =>
    page.route(`**/abwesenheiten/${pfad}`, (route) =>
      route.fulfill({ status: 500, json: { fehler: "intern" } }),
    );
  await ablehnen("*/bescheinigung");
  await page.goto("/abwesenheiten");
  const karte = page.getByRole("region", { name: t("abw_krank_titel") });
  await karte.getByRole("button", { name: t("abw_krank_melden") }).click();
  const bescheinigung = karte.getByLabel(t("abw_bescheinigung"), { exact: true });
  await bescheinigung.selectOption("eau");
  await expect(page.getByRole("alert").filter({ hasText: t("fehler_speichern") })).toBeVisible();
  await expect(bescheinigung).toHaveValue("");

  await ablehnen("einstellungen");
  await page.goto("/einstellungen");
  const abTag = page.getByLabel(t("abw_einstellung_label"), { exact: true });
  const vorher = await abTag.inputValue();
  await abTag.selectOption({ index: 0 });
  await expect(page.getByRole("alert").filter({ hasText: t("fehler_speichern") })).toBeVisible();
  await expect(abTag).toHaveValue(vorher);
});
