import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, type TestInfo, test } from "@playwright/test";
import { betriebAnlegen, einladungAnnehmen, senden, zweiterBrowser } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

/* Displays that said something untrue or left the person without a next step (#216) */

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

/** A day some days from today in Berlin, as YYYY-MM-DD */
const inTagen = (tage: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    Date.now() + tage * 86_400_000,
  );

const axe = async (page: Page) => {
  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }
};

/** Weber with Sandra in her own browser, without a working-time model */
const weber = async (jonas: Page, browser: Browser, info: TestInfo) => {
  await betriebAnlegen(jonas);
  const sandra = await zweiterBrowser(browser, info);
  const nutzerId = await einladungAnnehmen(jonas, sandra, "Sandra Kühn");
  return { sandra, nutzerId };
};

/** The areas offered: the sidebar at the desktop, the list under Mehr on a phone */
const bereiche = async (page: Page, mobil: boolean) => {
  await page.goto(mobil ? "/mehr" : "/");
  const ort = mobil
    ? page.getByRole("main")
    : page.getByRole("navigation", { name: t("nav_bereiche") });
  await expect(ort.getByRole("link", { name: t("nav_einstellungen") })).toBeVisible();
  return ort.getByRole("link", { name: t("nav_auswertungen") });
};

test("Auswertungen is offered only to whom it shows something @phone", async ({
  page: jonas,
  browser,
  isMobile,
}, info) => {
  const { sandra } = await weber(jonas, browser, info);
  await expect(await bereiche(jonas, isMobile)).toBeVisible();
  await expect(await bereiche(sandra, isMobile)).toHaveCount(0);

  // the address opened directly says why there is nothing and what would change it
  await sandra.goto("/auswertungen");
  const main = sandra.getByRole("main");
  await expect(main).toContainText(t("auswertungen_leer_person"));
  await expect(main).not.toContainText("kommt bald");
  await axe(sandra);

  await senden(jonas, "PUT", "/api/v1/projektzeit/auslastung/einstellung", { jePerson: true });
  await expect(await bereiche(sandra, isMobile)).toBeVisible();
});

test("without the server Auswertungen stays with whom it was last offered @phone", async ({
  page: jonas,
  browser,
  isMobile,
}, info) => {
  const { sandra } = await weber(jonas, browser, info);
  await senden(jonas, "PUT", "/api/v1/projektzeit/auslastung/einstellung", { jePerson: true });
  await expect(await bereiche(sandra, isMobile)).toBeVisible();
  // the device keeps what the business was last seen as
  await sandra.route("**/api/**", (route) => route.abort());
  await expect(await bereiche(sandra, isMobile)).toBeVisible();
  // the owner's page without the server says it could not load, not that there is nothing
  await jonas.goto("/");
  await jonas.route("**/api/**", (route) => route.abort());
  await jonas.goto("/auswertungen");
  await expect(jonas.getByText(t("laden_fehler")).first()).toBeVisible();
  await expect(jonas.getByText(t("auswertungen_leer_lohn"))).toHaveCount(0);
});

test("a business without project time names who sees the payroll export", async ({
  page: jonas,
  browser,
}, info) => {
  await betriebAnlegen(jonas, {
    beschaeftigte: true,
    schichten: true,
    kunden: false,
    stempelort: false,
  });
  const lea = await zweiterBrowser(browser, info);
  await einladungAnnehmen(jonas, lea, "Lea", "planer");
  await lea.goto("/auswertungen");
  await expect(lea.getByRole("main")).toContainText(t("auswertungen_leer_lohn"));
});

test("the budget ring names more than 100 % @phone", async ({ page }) => {
  await betriebAnlegen(page);
  const PZ = "/api/v1/projektzeit";
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const projekt = await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Bad Elbhof",
    budgetMinuten: 300,
  });
  const beginn = Date.parse(`${inTagen(-3)}T07:00:00Z`);
  await senden(page, "POST", `${PZ}/buchungen`, {
    projektId: projekt.projektId,
    taetigkeitId: "fahrt",
    beginn,
    ende: beginn + 474 * 60_000,
  });
  await page.goto("/projekte");
  const ring = page.getByTestId("budget-ring");
  await expect(ring).toContainText("158%");
  await expect(ring.locator("circle").last()).toHaveAttribute("stroke", "var(--danger)");
  await expect(ring.locator("circle").last()).toHaveAttribute("stroke-dashoffset", "0");
  await axe(page);
});

test("a date field takes the form its placeholder names, key by key @phone", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/abwesenheiten");
  // no end yet: the placeholder shows, in the letters of the language
  const bis = page.getByLabel(t("abw_krank_bis"), { exact: true });
  await expect(bis).toHaveAttribute("placeholder", "TT.MM.JJJJ");
  await axe(page);

  const start = page.getByLabel(t("abw_von"), { exact: true });
  const ende = page.getByLabel(t("abw_bis"), { exact: true });
  const [jahr, monat, tag] = inTagen(20).split("-");
  for (const feld of [start, ende]) {
    await feld.click();
    await feld.press("ControlOrMeta+a");
    await feld.pressSequentially(`${tag}.${monat}.${jahr}`);
    expect(await feld.evaluate((el) => (el as HTMLInputElement).checkValidity())).toBe(true);
    // not rewritten under the fingers, ISO for the form once the field is left
    await expect(feld).toHaveValue(`${tag}.${monat}.${jahr}`);
  }
  const antrag = page.waitForRequest("**/abwesenheiten/antrag");
  await ende.press("Enter");
  expect((await antrag).postDataJSON()).toMatchObject({ von: inTagen(20), bis: inTagen(20) });
});

test("typing a day under Zeiten never leaves it half way", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  const datum = page.getByLabel(t("zeiten_datum"), { exact: true });
  await datum.click();
  await datum.press("ControlOrMeta+a");
  await datum.pressSequentially("24.12.202", { delay: 30 });
  await expect(page).toHaveURL(/datum=2026-05-12/);
  await datum.press("6");
  await expect(page).toHaveURL(/datum=2026-12-24/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: t("zeiten_folgetag") }).click();
  await expect(datum).toHaveValue("2026-12-25");
});

test("a day without a stamp is not called checked @phone", async ({ page }) => {
  await betriebAnlegen(page);
  const befunde = page.getByRole("region", { name: t("befunde_titel") });
  await page.goto(`/zeiten?datum=${inTagen(-3)}`);
  await expect(befunde).toContainText(t("befunde_nichts"));
  await expect(befunde).not.toContainText(t("befunde_keine"));
  await axe(page);
  for (const tag of [0, 3]) {
    await page.goto(`/zeiten?datum=${inTagen(tag)}`);
    await expect(befunde).toContainText(t("befunde_noch_nichts"));
  }

  // a day worked without a finding stays green
  for (const [art, uhr] of [
    ["kommen", "08:00"],
    ["gehen", "12:00"],
  ])
    await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen/nachtrag", {
      art,
      zeitpunkt: Date.parse(`${inTagen(-3)}T${uhr}:00Z`),
      grund: "Zettel",
    });
  await page.goto(`/zeiten?datum=${inTagen(-3)}`);
  await expect(befunde).toContainText(t("befunde_keine"));
});

test("leave not on file says what is missing and who enters it @phone", async ({
  page: jonas,
  browser,
}, info) => {
  const { sandra, nutzerId } = await weber(jonas, browser, info);
  const datum = (tag: string) => {
    const [jahr, monat, tagImMonat] = tag.split("-").map(Number);
    return `${tagImMonat}.${monat}.${jahr}`;
  };
  await sandra.goto("/abwesenheiten");
  const konten = sandra.getByRole("region", { name: t("konten_titel") });
  await expect(konten).toContainText(
    t("konten_urlaub_fehlt_modell", { beginn: datum(inTagen(0)) }),
  );
  await expect(konten).toContainText(t("konten_urlaub_wer_inhaber"));
  await expect(konten).not.toContainText(t("konten_urlaub_wer_du"));
  await axe(sandra);

  await jonas.goto("/abwesenheiten");
  const andere = jonas.getByRole("region", { name: t("konten_titel") });
  await andere.getByLabel(t("konten_person")).selectOption({ label: "Sandra Kühn" });
  await expect(andere).toContainText(t("konten_urlaub_wer_du"));

  const { modellId } = await senden(jonas, "POST", "/api/v1/arbeitszeit/modelle", {
    name: "Vollzeit",
    sollMinuten: [480, 480, 480, 480, 480, 0, 0],
    lohnArt: "monat",
    lohnCent: null,
    minijob: false,
    gueltigAb: "2026-01-01",
  });
  const zuordnen = (gueltigAb: string) =>
    senden(jonas, "PUT", `/api/v1/arbeitszeit/personen/${nutzerId}/modell`, {
      modellId,
      gueltigAb,
    });
  await zuordnen(inTagen(5));
  await sandra.reload();
  await expect(konten).toContainText(
    t("konten_urlaub_fehlt_modell_ab", { ab: datum(inTagen(5)), beginn: datum(inTagen(0)) }),
  );
  await zuordnen(inTagen(0));
  await sandra.reload();
  await expect(konten).not.toContainText(t("abw_nicht_hinterlegt"));
});

test.describe("in Arabic", () => {
  test.use({ locale: "ar" });

  test("the date reads day first and stays clear of the calendar button @phone", async ({
    page,
  }) => {
    await betriebAnlegen(page);
    await page.goto("/zeiten?datum=2026-12-24");
    const anzeige = page.getByText("24/12/2026", { exact: true });
    await expect(anzeige).toBeVisible();
    const feld = page.getByLabel(messagesOf("ar").zeiten_datum ?? "", { exact: true });
    const text = await anzeige.boundingBox();
    const knopf = await feld.locator("..").getByRole("button").first().boundingBox();
    expect(text?.x ?? 0).toBeGreaterThanOrEqual((knopf?.x ?? 0) + (knopf?.width ?? 0));
    await axe(page);
  });
});
