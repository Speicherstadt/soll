import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, einladungAnnehmen, senden, zweiterBrowser } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;
const gutschrift = (dauer: string) => t("zeiten_gutschrift").replace("{dauer}", dauer);

/**
 * The Soll of each day by R-33 (#183): Weber Haustechnik in Hamburg with Sandra on Mo–Fr 8:00 from
 * May 2026. She works 8:00 on Thursday 14 May, Christi Himmelfahrt, and takes Friday 15 May off.
 */
const weberImMai = async (sandra: Page, browser: Parameters<typeof zweiterBrowser>[0]) => {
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
      zeitpunkt: Date.parse(`2026-05-14T${uhrzeit}:00+02:00`),
      grund: "Stundenzettel auf Papier",
    });
  }
  const { abwesenheitId } = await senden(
    sandra,
    "POST",
    "/api/v1/arbeitszeit/abwesenheiten/antrag",
    {
      art: "urlaub",
      von: "2026-05-15",
      bis: "2026-05-15",
    },
  );
  await senden(jonas, "POST", `/api/v1/arbeitszeit/abwesenheiten/${abwesenheitId}/freigeben`, {});
  return { jonas, nutzerId };
};

const ohneVerstoesse = async (page: Page) => {
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  }
};

test("a holiday has Soll 0 and its name, leave its credit, in the day and the month @phone", async ({
  page,
  browser,
}) => {
  const { jonas, nutzerId } = await weberImMai(page, browser);

  // the day: Christi Himmelfahrt takes the Soll, so 8:00 worked is +8:00
  await jonas.goto(`/zeiten?datum=2026-05-14&person=${nutzerId}`);
  const main = jonas.getByRole("main");
  await expect(main).toContainText("Christi Himmelfahrt");
  await expect(main).toContainText("+8:00");
  await ohneVerstoesse(jonas);

  // the leave day: Ist is the credit, the day is even
  await jonas.goto(`/zeiten?datum=2026-05-15&person=${nutzerId}`);
  await expect(main).toContainText(gutschrift("8:00"));
  await expect(main).toContainText("+0:00");

  // the month: worked holiday, leave, and a holiday off, each with its Soll by R-33
  await jonas.goto(`/monat?monat=2026-05&person=${nutzerId}`);
  const tage = jonas.getByRole("table", { name: t("monat_tage") });
  const himmelfahrt = tage.getByRole("row", { name: /14\.5\./ });
  await expect(himmelfahrt).toContainText("Christi Himmelfahrt");
  await expect(himmelfahrt).toContainText("+8:00");
  const ersterMai = tage.getByRole("row", { name: /\b1\.5\./ });
  await expect(ersterMai).toContainText("Tag der Arbeit");
  const urlaub = tage.getByRole("row", { name: /15\.5\./ });
  await expect(urlaub).toContainText(gutschrift("8:00"));
  await expect(urlaub).toContainText("+0:00");
  const summen = jonas.getByRole("region", { name: t("monat_summen") });
  // Soll 144:00 (18 working days), Ist 8:00 worked and 8:00 credited
  await expect(summen).toContainText("144:00");
  await expect(summen).toContainText("16:00");
  await ohneVerstoesse(jonas);
});

test("Heute shows the credit of leave in Ist and the name of a holiday @phone", async ({
  page,
  browser,
}) => {
  await weberImMai(page, browser);
  // the day of the run is any day: only the day's values are replaced, the rest is the server's
  const werte = { sollMinuten: 480, feiertag: null as string | null, gutschriftMinuten: 480 };
  await page.route(/\/api\/v1\/arbeitszeit\/tag(\?|$)/, async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, json: { ...(await antwort.json()), ...werte } });
  });
  const main = page.getByRole("main");
  await page.goto("/");
  await expect(main).toContainText(gutschrift("8:00"));
  await expect(main).toContainText("Ist: 8:00");

  Object.assign(werte, { sollMinuten: 0, feiertag: "Christi Himmelfahrt", gutschriftMinuten: 0 });
  await page.reload();
  await expect(main).toContainText("Christi Himmelfahrt");
  await expect(main).not.toContainText(gutschrift("8:00"));
  await ohneVerstoesse(page);
});
