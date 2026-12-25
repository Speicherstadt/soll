import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, einladungAnnehmen, senden, zweiterBrowser } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

/**
 * Weber Haustechnik in Hamburg with Sandra on Mo–Fr 8:00, who worked Tuesday 12 May 2026 8:00 with
 * half an hour's break; Thursday 14 May is Christi Himmelfahrt
 */
const weberMitWoche = async (sandra: Page, browser: Parameters<typeof zweiterBrowser>[0]) => {
  const jonas = await zweiterBrowser(browser, test.info());
  await betriebAnlegen(jonas);
  const nutzerId = await einladungAnnehmen(jonas, sandra, "Sandra Kühn");
  const modell = await senden(jonas, "POST", "/api/v1/arbeitszeit/modelle", {
    name: "Vollzeit",
    sollMinuten: [480, 480, 480, 480, 480, 0, 0],
    lohnArt: "monat",
    lohnCent: null,
    minijob: false,
    gueltigAb: "2026-01-01",
  });
  await senden(jonas, "PUT", `/api/v1/arbeitszeit/personen/${nutzerId}/modell`, {
    modellId: modell.modellId,
    gueltigAb: "2026-05-01",
  });
  for (const [art, uhrzeit] of [
    ["kommen", "08:00"],
    ["pause_beginn", "12:00"],
    ["pause_ende", "12:30"],
    ["gehen", "16:30"],
  ] as const) {
    await senden(jonas, "POST", "/api/v1/arbeitszeit/stempelungen/nachtrag", {
      nutzerId,
      art,
      zeitpunkt: Date.parse(`2026-05-12T${uhrzeit}:00+02:00`),
      grund: "Stundenzettel auf Papier",
    });
  }
  return { jonas, nutzerId };
};

test("the week of a person: Soll, Ist and holiday, a day opens and the way back keeps the week @phone", async ({
  page,
  browser,
}) => {
  const { jonas, nutzerId } = await weberMitWoche(page, browser);
  // Monday 11 May 7:00 to 18:00 without a break: findings with their norm, long enough to wrap
  for (const [art, uhrzeit] of [
    ["kommen", "07:00"],
    ["gehen", "18:00"],
  ] as const) {
    await senden(jonas, "POST", "/api/v1/arbeitszeit/stempelungen/nachtrag", {
      nutzerId,
      art,
      zeitpunkt: Date.parse(`2026-05-11T${uhrzeit}:00+02:00`),
      grund: "Stundenzettel auf Papier",
    });
  }
  // Sandra takes Friday 15 May off; Jonas approves it
  const { abwesenheitId } = await senden(page, "POST", "/api/v1/arbeitszeit/abwesenheiten/antrag", {
    art: "urlaub",
    von: "2026-05-15",
    bis: "2026-05-15",
  });
  await senden(jonas, "POST", `/api/v1/arbeitszeit/abwesenheiten/${abwesenheitId}/freigeben`, {});

  await jonas.goto("/zeiten?datum=2026-05-13");
  await jonas.getByRole("link", { name: t("zeiten_woche"), exact: true }).click();
  await jonas.getByLabel(t("zeiten_person")).selectOption({ label: "Sandra Kühn" });
  const woche = jonas.getByRole("table", { name: t("zeiten_woche_tage") });
  await expect(woche.getByRole("row")).toHaveCount(8);
  await expect(woche).toContainText("Christi Himmelfahrt");
  await expect(woche.getByRole("row", { name: /12\.5\./ })).toContainText("8:00");
  // added by hand, so the week marks it as the month does (DESIGN.md, "Kontrolle sichtbar machen")
  await expect(woche.getByRole("row", { name: /12\.5\./ })).toContainText(t("monat_geaendert"));
  await expect(woche.getByRole("row", { name: /11\.5\./ })).toContainText("§ 3 Satz 2 ArbZG");
  // the leave day's row carries its credit, so the rows add up to the week's Ist
  await expect(woche.getByRole("row", { name: /15\.5\./ })).toContainText(
    de.zeiten_gutschrift?.replace("{dauer}", "8:00") ?? "zeiten_gutschrift",
  );
  const summen = jonas.getByRole("region", { name: t("monat_summen") });
  // Soll Mo, Di, Mi, Fr at 8:00, Christi Himmelfahrt 0; Ist 11:00 and 8:00 worked and 8:00 leave
  await expect(summen).toContainText("32:00");
  await expect(summen).toContainText("27:00");
  await expect(summen).toContainText("-5:00");
  // nothing scrolls sideways, not even the table with its findings at the phone
  const querscroll = await jonas.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("main table")].some((element) => {
      const rahmen = element === document.documentElement ? element : element.parentElement;
      return rahmen !== null && rahmen.scrollWidth > rahmen.clientWidth;
    }),
  );
  expect(querscroll).toBe(false);
  for (const farben of ["light", "dark"] as const) {
    await thema(jonas, farben);
    expect((await new AxeBuilder({ page: jonas }).include("main").analyze()).violations).toEqual(
      [],
    );
  }

  // a row opens its day for the same person; the week is one click back
  await woche.getByRole("link", { name: /12\.5\./ }).click();
  await expect(jonas).toHaveURL(`/zeiten?datum=2026-05-12&person=${nutzerId}`);
  await expect(jonas.getByLabel(t("zeiten_person"))).toHaveValue(nutzerId);
  await jonas.goBack();
  await expect(woche).toContainText("Christi Himmelfahrt");
  await expect(jonas.getByLabel(t("zeiten_person"))).toHaveValue(nutzerId);

  // the switcher takes the person and the day's month along; a day of the month opens in Zeiten
  // too, and back is the same month and person
  await jonas.getByRole("link", { name: t("monat_titel"), exact: true }).click();
  await expect(jonas).toHaveURL(`/monat?monat=2026-05&person=${nutzerId}`);
  await expect(jonas.getByRole("heading", { level: 1 })).toContainText("Sandra Kühn");
  await jonas
    .getByRole("table", { name: t("monat_tage") })
    .getByRole("link", { name: /12\.5\./ })
    .click();
  await expect(jonas).toHaveURL(`/zeiten?datum=2026-05-12&person=${nutzerId}`);
  await jonas.goBack();
  await expect(jonas.getByRole("heading", { level: 1 })).toContainText("Mai 2026");
  await expect(jonas.getByRole("heading", { level: 1 })).toContainText("Sandra Kühn");
});

test("Sandra sees her own week; without a model its Soll is „nicht hinterlegt“", async ({
  page,
  browser,
}) => {
  const { jonas, nutzerId } = await weberMitWoche(page, browser);
  // a day worked on Tuesday 28 April, before the model holds from 1 May: employed, Soll unknown
  for (const [art, uhrzeit] of [
    ["kommen", "08:00"],
    ["gehen", "12:00"],
  ] as const) {
    await senden(jonas, "POST", "/api/v1/arbeitszeit/stempelungen/nachtrag", {
      nutzerId,
      art,
      zeitpunkt: Date.parse(`2026-04-28T${uhrzeit}:00+02:00`),
      grund: "Stundenzettel auf Papier",
    });
  }
  await page.goto("/zeiten?ansicht=woche&datum=2026-04-28");
  const woche = page.getByRole("table", { name: t("zeiten_woche_tage") });
  await expect(woche.getByRole("row", { name: /28\.4\./ })).toContainText(
    t("soll_nicht_hinterlegt"),
  );
  await expect(woche.getByRole("row", { name: /28\.4\./ })).toContainText("4:00");
  await expect(page.getByRole("region", { name: t("monat_summen") })).toContainText(
    "Soll nicht hinterlegt",
  );
  await expect(woche).toContainText("Tag der Arbeit");
  await page.getByRole("button", { name: t("zeiten_folgewoche") }).click();
  await expect(woche.getByRole("row", { name: /4\.5\./ })).toContainText("8:00");
});

test("payroll sees another person's day without correcting it", async ({ page, browser }) => {
  const { jonas } = await weberMitWoche(page, browser);
  const lohn = await zweiterBrowser(browser, test.info());
  await einladungAnnehmen(jonas, lohn, "Lena Lohn", "lohnbuero");
  await lohn.goto("/zeiten");
  await lohn.getByLabel(t("zeiten_person")).selectOption({ label: "Sandra Kühn" });
  await expect(lohn.getByText(t("tag_soll")).first()).toBeVisible();
  // only owner and planner correct another's times (rollen.ts on the server)
  await expect(lohn.getByRole("button", { name: t("nachtragen") })).toHaveCount(0);
});

test("a refused working-time model does not stay chosen", async ({ page, browser }) => {
  const { jonas } = await weberMitWoche(page, browser);
  await senden(jonas, "POST", "/api/v1/arbeitszeit/modelle", {
    name: "Teilzeit",
    sollMinuten: [240, 240, 240, 240, 240, 0, 0],
    lohnArt: "monat",
    lohnCent: null,
    minijob: false,
  });
  await jonas.goto("/zeiten");
  await jonas.getByLabel(t("zeiten_person")).selectOption({ label: "Sandra Kühn" });
  const wahl = jonas.getByLabel(t("zeiten_modell"), { exact: true });
  await expect(wahl.locator("option:checked")).toHaveText("Vollzeit");
  await jonas.route("**/modell", (route) =>
    route.fulfill({ status: 500, json: { fehler: "intern" } }),
  );
  await wahl.selectOption({ label: "Teilzeit" });
  await expect(jonas.getByRole("alert").filter({ hasText: t("fehler_speichern") })).toBeVisible();
  await expect(wahl.locator("option:checked")).toHaveText("Vollzeit");
});
