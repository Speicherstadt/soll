import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

/* What a date field hands on (#216): never silently another day than the one standing in it */

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

const tippen = async (page: Page, label: string, text: string) => {
  const feld = page.getByLabel(label, { exact: true });
  await feld.click();
  await feld.press("ControlOrMeta+a");
  await feld.pressSequentially(text);
  return feld;
};

test("Zeiten: a short year, left with Tab, does not open today instead", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  const feld = await tippen(page, t("zeiten_datum"), "03.03.26");
  await feld.press("Tab");
  // the field goes back to the day whose times are on screen
  await expect(feld).toHaveValue("2026-05-12");
  await expect(page).toHaveURL(/datum=2026-05-12/);
});

test("Heute: a short year, left with Tab, keeps the stopwatch and its date field", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/");
  const heute = await page.getByLabel(t("stoppuhr_tag"), { exact: true }).inputValue();
  const anfragen: string[] = [];
  page.on(
    "request",
    (r) => void (/03\.03/.test(decodeURIComponent(r.url())) && anfragen.push(r.url())),
  );
  const feld = await tippen(page, t("stoppuhr_tag"), "03.03.26");
  await feld.press("Tab");
  await expect(feld).toHaveValue(heute);
  expect(anfragen).toEqual([]);
});

test("Heute: a day cleared key by key and typed again is not mixed with today", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/");
  const feld = page.getByLabel(t("stoppuhr_tag"), { exact: true });
  await feld.fill("2026-05-12");
  const heute = page.waitForResponse(
    (r) => /projektzeit/.test(r.url()) && !/2026-05-12/.test(r.url()),
  );
  await feld.press("ControlOrMeta+a");
  await feld.press("Backspace");
  await heute;
  await feld.pressSequentially("24.12.2026", { delay: 60 });
  await expect(feld).toHaveValue("24.12.2026");
  await feld.press("Tab");
  await expect(feld).toHaveValue("2026-12-24");
});

test("a form sent while the field still has the focus gets YYYY-MM-DD", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/abwesenheiten");
  await tippen(page, t("abw_von"), "04.03.2027");
  await tippen(page, t("abw_bis"), "05.03.2027");
  const antrag = page.waitForRequest("**/abwesenheiten/antrag");
  await page
    .getByRole("main")
    .getByRole("button", { name: t("abw_antrag_titel") })
    .evaluate((el) => (el as HTMLButtonElement).click());
  expect((await antrag).postDataJSON()).toMatchObject({ von: "2027-03-04", bis: "2027-03-05" });
});

test("Zeiten: the next day chosen while the field has the focus stays", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  const feld = await tippen(page, t("zeiten_datum"), "24.12.2026");
  await expect(page).toHaveURL(/datum=2026-12-24/);
  await page
    .getByRole("button", { name: t("zeiten_folgetag") })
    .evaluate((el) => (el as HTMLButtonElement).click());
  await expect(page).toHaveURL(/datum=2026-12-25/);
  // the text typed before gives way to the day chosen, and leaving the field changes nothing
  await expect(feld).toHaveValue("2026-12-25");
  await feld.blur();
  await expect(feld).toHaveValue("2026-12-25");
  await expect(page).toHaveURL(/datum=2026-12-25/);
});

const langsam = (page: Page) =>
  page.route(/arbeitszeit\/tag/, async (route) => {
    await new Promise((fertig) => setTimeout(fertig, 1500));
    await route.continue().catch(() => undefined);
  });

test("Zeiten: the next day follows the typed one, also while its times still load", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  await expect(page.getByRole("region", { name: t("befunde_titel") })).toBeVisible();
  await langsam(page);
  await tippen(page, t("zeiten_datum"), "24.12.2026");
  await expect(page).toHaveURL(/datum=2026-12-24/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: t("zeiten_folgetag") }).click();
  await expect(page).toHaveURL(/datum=2026-12-25/);
});

test("Zeiten: two steps to the next day while the first still loads", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/zeiten?datum=2026-05-12");
  await expect(page.getByRole("region", { name: t("befunde_titel") })).toBeVisible();
  await langsam(page);
  const weiter = page.getByRole("button", { name: t("zeiten_folgetag") });
  await weiter.click();
  await expect(page).toHaveURL(/datum=2026-05-13/);
  await weiter.click();
  await expect(page).toHaveURL(/datum=2026-05-14/);
});

test("Dienstplan: a shift is never saved on a day that no longer stands in the field @phone", async ({
  page,
  isMobile,
}) => {
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Elbe", land: "HH" });
  await page.goto("/dienstplan");
  const hinzufuegen = page.getByRole("button", { name: t("plan_hinzufuegen"), exact: true });
  await (isMobile ? hinzufuegen : page.locator("[data-zelle] button").first()).click();
  const dialog = page.getByRole("dialog");
  const feld = dialog.getByLabel(t("plan_tag"), { exact: true });
  for (const [text, tag] of [
    ["03.03.27", "03.03.27"],
    ["", ""],
    ["03.03.2027", "2027-03-03"],
  ] as const) {
    await feld.click();
    await feld.press("ControlOrMeta+a");
    await feld.press("Backspace");
    await feld.pressSequentially(text);
    const anfrage = page.waitForRequest((r) => r.method() === "POST" && /schicht/.test(r.url()));
    await dialog
      .getByRole("button", { name: t("plan_speichern") })
      .evaluate((el) => (el as HTMLButtonElement).click());
    expect((await anfrage).postDataJSON().tag).toBe(tag);
    // the server refuses what is no day
    if (tag !== "2027-03-03")
      await expect(dialog.getByRole("alert")).toHaveText(t("plan_fehler_tag"));
  }
  await expect(dialog).toBeHidden();
});

test("a day that does not exist stays as typed and is refused @phone", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/abwesenheiten");
  for (const text of ["2026-02-30", "30.02.2026"]) {
    const feld = await tippen(page, t("abw_von"), text);
    await feld.press("Tab");
    await expect(feld).toHaveValue(text);
    expect(await feld.evaluate((el) => (el as HTMLInputElement).checkValidity())).toBe(false);
    await expect(page.getByText("02.03.2026", { exact: true })).toHaveCount(0);
  }
});

test("Prüfexport: no download while a day of the period is half typed", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/export");
  const csv = page.getByRole("link", { name: t("pruefexport_csv") });
  await expect(csv).toBeVisible();
  await tippen(page, t("pruefexport_von"), "01.10.202");
  await expect(csv).toHaveCount(0);
  await expect(page.getByText(t("pruefexport_fehler_zeitraum"))).toBeVisible();
});

/** Empties the field and types, key by key; the calendar closes */
const ersetzen = async (feld: ReturnType<Page["getByLabel"]>, text: string) => {
  await feld.click();
  await feld.press("ControlOrMeta+a");
  await feld.press("Backspace");
  await feld.pressSequentially(text);
  await feld.press("Escape");
};

test("Angaben: an end without a begin is refused, and nothing still says saved", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await senden(page, "POST", "/api/v1/standorte", { name: "Elbe", land: "HH" });
  await page.goto("/dienstplan");
  await page.getByRole("button", { name: t("plan_angaben"), exact: true }).click();
  const dialog = page.getByRole("dialog", { name: t("plan_angaben") });
  const speichern = dialog.getByRole("button", { name: t("plan_speichern") });
  await expect(speichern).toBeEnabled();
  const von = dialog.getByLabel(t("plan_angaben_von"), { exact: true });
  await ersetzen(von, "01.11.2026");
  await ersetzen(dialog.getByLabel(t("plan_angaben_bis"), { exact: true }), "24.12.2026");
  await speichern.click();
  const gespeichert = dialog.getByText(t("plan_angaben_gespeichert"), { exact: true });
  await expect(gespeichert).toBeVisible();
  await ersetzen(von, "");
  await speichern.click();
  await expect(dialog.getByRole("alert")).toHaveText(t("fehler_speichern"));
  await expect(gespeichert).toHaveCount(0);
});

test("Auswertung: from and to typed one after the other both hold while it loads", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/projekte?reiter=auswertung&von=2026-05-01&bis=2026-05-31");
  const von = page.getByLabel(t("nachweis_von"), { exact: true });
  await expect(von).toHaveValue("2026-05-01");
  await page.waitForLoadState("networkidle");
  await page.route(/projektzeit\/auswertung/, async (route) => {
    await new Promise((fertig) => setTimeout(fertig, 2500));
    await route.continue().catch(() => undefined);
  });
  await ersetzen(von, "01.03.2026");
  await ersetzen(page.getByLabel(t("nachweis_bis"), { exact: true }), "30.06.2026");
  await expect(page).toHaveURL(/bis=2026-06-30/);
  await expect(page).toHaveURL(/von=2026-03-01/);
});

test("Haben: nothing is asked for a day half typed", async ({ page }) => {
  const PZ = "/api/v1/projektzeit";
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  await senden(page, "POST", `${PZ}/projekte`, { kundeId: kunde.kundeId, name: "Bad Elbhof" });
  await page.goto("/projekte");
  await page.getByRole("tab", { name: t("projekte_tab_haben") }).click();
  const zugang = page.getByRole("form", { name: t("haben_zugang") });
  await zugang.getByLabel(t("haben_adresse")).fill("http://127.0.0.1:28210");
  await zugang.getByLabel(t("haben_token")).fill("hb_e2e");
  await zugang.getByRole("button", { name: t("haben_speichern") }).click();
  await expect(zugang.getByText(t("haben_token_gesetzt"))).toBeVisible();
  const anfragen: string[] = [];
  page.on("request", (r) => {
    const von = new URL(r.url()).searchParams.get("von");
    if (von !== null) anfragen.push(von);
  });
  const von = page.getByLabel(t("nachweis_von")).last();
  await ersetzen(von, "03.03.26");
  // the day that follows is asked for, and it alone
  await ersetzen(von, "04.03.2026");
  await expect.poll(() => anfragen).toContain("2026-03-04");
  expect(anfragen.filter((tag) => tag !== "2026-03-04")).toEqual([]);
});

test("Sollquelle: cleared and saved is refused, not saved for the day proposed", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  const feld = page.getByLabel(t("target_source_from"), { exact: true });
  await ersetzen(feld, "");
  await expect(feld).toHaveValue("");
  const abschnitt = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: t("target_source_title") }) });
  await abschnitt.getByRole("button", { name: t("plan_speichern") }).click();
  await expect(abschnitt.getByRole("alert")).toHaveText(t("fehler_speichern"));
});

for (const locale of ["de", "ar"] as const)
  test.describe(`the reason of the browser in ${locale}`, () => {
    test.use({ locale });

    test("names the form to type and the first day allowed", async ({ page }) => {
      const texte = messagesOf(locale);
      await betriebAnlegen(page);
      await page.goto("/abwesenheiten");
      const meldung = (feld: ReturnType<Page["getByLabel"]>) =>
        feld.evaluate((el) => (el as HTMLInputElement).validationMessage);
      const bis = page.getByLabel(texte.abw_krank_bis ?? "", { exact: true });
      const form = (await bis.getAttribute("placeholder")) ?? "";
      await ersetzen(bis, "24.12.26");
      expect(await meldung(bis)).toBe((texte.datum_ungueltig ?? "").replace("{form}", form));
      const heute = new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Europe/Berlin",
      })
        .format(Date.now())
        .replace(/[\u200e\u200f]/g, "");
      await ersetzen(bis, "01.01.2020");
      expect(await meldung(bis)).toBe((texte.datum_fruehestens ?? "").replace("{tag}", heute));
      await ersetzen(bis, "");
      expect(await meldung(bis)).toBe("");
    });
  });
