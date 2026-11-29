import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

const PZ = "/api/v1/projektzeit";

/** Yesterday in Berlin as YYYY-MM-DD: a day whose hours all lie in the past */
const gestern = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    Date.now() - 24 * 60 * 60 * 1000,
  );

/** Weber Haustechnik with the order "Bad Elbhof" (40 hours) and the activity Montage */
const werkstatt = async (page: Page) => {
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Bad Elbhof",
    budgetMinuten: 2_400,
  });
  await senden(page, "POST", `${PZ}/taetigkeiten`, { name: "Montage" });
};

const stoppuhr = (page: Page) => page.getByRole("region", { name: t("stoppuhr_titel") });
const montage = `Bad Elbhof · Montage`;
const fahrt = `${t("stoppuhr_ohne_auftrag")} · ${t("taetigkeit_fahrt")}`;

test("books by hand, sees the hint, starts, switches in one tap and stops @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();

  // a booking by hand on yesterday, which has no stamp: more project time than working time
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  await expect(bereich.getByText(t("stoppuhr_leer"))).toBeVisible();
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await dialog.getByLabel(t("buchung_beginn")).fill("08:00");
  await dialog.getByLabel(t("buchung_ende")).fill("09:00");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByLabel(t("stoppuhr_notiz")).fill("Vorwand");
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  const zeile = bereich.getByRole("row", { name: /Bad Elbhof/ });
  await expect(zeile).toContainText("08:00–09:00");
  await expect(zeile).toContainText("1:00");
  await expect(zeile).toContainText("Vorwand");
  await expect(bereich.getByRole("status")).toContainText(t("stoppuhr_hinweis_titel"));
  await expect(bereich.getByRole("status")).toContainText(
    t("stoppuhr_hinweis_text", { gebucht: "1:00", gestempelt: "0:00", ueber: "1:00" }),
  );

  // changed until it is billed
  await zeile.getByRole("button", { name: t("buchung_aendern", { name: montage }) }).click();
  const aendern = page.getByRole("dialog", { name: t("buchung_titel_aendern") });
  await aendern.getByLabel(t("buchung_ende")).fill("10:00");
  await aendern.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(zeile).toContainText("2:00");

  // the form proposes what was booked last: one tap resumes it
  const neu = bereich.getByRole("form", { name: t("stoppuhr_neu") });
  const auftrag = neu.getByLabel(t("stoppuhr_auftrag"));
  const taetigkeit = neu.getByLabel(t("stoppuhr_taetigkeit"));
  await expect(auftrag.locator(`optgroup[label="${t("stoppuhr_zuletzt")}"] option`)).toHaveText([
    "Bad Elbhof",
  ]);
  await expect(auftrag.locator("option:checked")).toHaveText("Bad Elbhof");
  await expect(taetigkeit.locator("option:checked")).toHaveText("Montage");
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  await expect(bereich.getByText(montage, { exact: true }).first()).toBeVisible();

  // anything else from the selects, then the form proposes switching back
  await auftrag.selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await taetigkeit.selectOption({ label: t("taetigkeit_fahrt") });
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect(bereich.getByText(fahrt, { exact: true }).first()).toBeVisible();
  await expect(auftrag.locator("option:checked")).toHaveText("Bad Elbhof");
  await expect(taetigkeit.locator("option:checked")).toHaveText("Montage");
  // choosing an order booked last picks the activity booked last on it
  await auftrag.selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await auftrag.selectOption({ label: "Bad Elbhof" });
  await expect(taetigkeit.locator("option:checked")).toHaveText("Montage");
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect(bereich.getByText(montage, { exact: true }).first()).toBeVisible();

  await bereich.getByRole("button", { name: t("stoppuhr_stoppen") }).click();
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();

  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }

  // the booking feeds the order's budget
  await page.goto("/projekte");
  await expect(page.getByRole("row", { name: /Bad Elbhof/ })).toContainText(
    t("budget_verbraucht", { verbraucht: "2:00", budget: "40:00" }),
  );
});

test("a booking added right after choosing another day lands on that day", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();
  // the answer for the day chosen is held: the click comes while it still loads, as on a slow network
  let freigeben = () => {};
  const frei = new Promise<void>((resolve) => {
    freigeben = resolve;
  });
  const tag = gestern();
  await page.route(
    (url) => url.pathname === `${PZ}/stoppuhr` && url.searchParams.get("tag") === tag,
    async (route) => {
      await frei;
      await route.continue();
    },
    { times: 1 },
  );
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(tag);
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  freigeben();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await dialog.getByLabel(t("buchung_beginn")).fill("08:00");
  await dialog.getByLabel(t("buchung_ende")).fill("09:00");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(bereich.getByRole("row", { name: /Bad Elbhof/ })).toContainText("08:00–09:00");
});

test("a booking added right after clearing the day lands on today", async ({ page }) => {
  await page.clock.install();
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  const feld = bereich.getByLabel(t("stoppuhr_tag"), { exact: true });
  await feld.fill(gestern());
  await expect(bereich.getByText(t("stoppuhr_leer"))).toBeVisible();
  // past the cache's five minutes today's answer has gone and loads again; it is held meanwhile
  await page.clock.fastForward("06:00");
  let freigeben = () => {};
  const frei = new Promise<void>((resolve) => {
    freigeben = resolve;
  });
  await page.route(
    (url) => url.pathname === `${PZ}/stoppuhr` && !url.searchParams.has("tag"),
    async (route) => {
      await frei;
      await route.continue();
    },
    { times: 1 },
  );
  await feld.fill("");
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  freigeben();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  const heute = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    await page.evaluate(() => Date.now()),
  );
  await expect(dialog.getByLabel(t("buchung_datum"))).toHaveValue(heute);
});

test("Heute shows only the stopwatch without working time @phone", async ({ page }) => {
  await betriebAnlegen(page, {
    beschaeftigte: false,
    schichten: false,
    kunden: true,
    stempelort: false,
  });
  await page.goto("/");
  await expect(stoppuhr(page)).toBeVisible();
  await expect(page.getByRole("button", { name: t("stempeln_kommen") })).toHaveCount(0);
});
