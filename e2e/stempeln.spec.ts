import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { heuteImDienst, senden, weberMitSandra } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { stempelungenAufklappen } from "./seiten.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

const knopf = (page: Page, key: string) => page.getByRole("button", { name: t(key), exact: true });
const laufend = (page: Page) => page.getByRole("region", { name: t("tag_laufend") });

test("stamps a day on Heute with the minutes and the next finding @phone", async ({
  page,
  browser,
}) => {
  const { jonas, nutzerId } = await weberMitSandra(page, browser, test.info());
  await heuteImDienst(jonas, nutzerId);
  await page.goto("/");
  await expect(laufend(page)).toContainText(t("stempeln_zustand_aus"));
  await expect(laufend(page)).toContainText("8:00");

  await knopf(page, "stempeln_kommen").click();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit \d\d:\d\d$/);
  await expect(laufend(page).getByRole("definition").nth(1)).toHaveText(/^0:0\d$/);
  // the next finding with its norm: the break owed after six hours (§ 4 ArbZG)
  await expect(page.getByText(/^Pause fällig in [56]:\d\d$/)).toBeVisible();
  await expect(page.getByText(/· § 4 ArbZG$/)).toBeVisible();

  await knopf(page, "stempeln_pause_starten").click();
  await expect(page.getByTestId("zustand")).toHaveText(/^In Pause seit \d\d:\d\d$/);
  await expect(knopf(page, "stempeln_pause_beenden")).toHaveAttribute("aria-pressed", "true");
  await knopf(page, "stempeln_pause_beenden").click();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
  await knopf(page, "stempeln_gehen").click();
  await expect(page.getByTestId("zustand")).toHaveText(t("stempeln_zustand_aus"));
  await expect(page.getByText(/^Ruhezeit bis /)).toBeVisible();
  await expect(page.getByText("· § 5 Abs. 1 ArbZG", { exact: false })).toBeVisible();
  await stempelungenAufklappen(page, t("stempelungen_titel"));
  const liste = page.getByRole("list", { name: t("stempelungen_titel") });
  await expect(liste.getByRole("listitem")).toHaveCount(4);
  // the icon of an icon button keeps its 16 px (the padding of the button size once squeezed it)
  const icon = await liste.getByRole("button").first().locator("svg").boundingBox();
  expect(icon?.width).toBe(16);
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
});

test("stamps once when the button is pressed again before the day has reloaded", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  // a slow network: the day comes back only well after the stamp was taken. Matched by its path:
  // one's own day is asked without a query string (`/tag`, not `/tag?`), which a glob on `tag?**`
  // never caught, so the day came back at once and the second press raced the reload
  let verzoegert = 0;
  await page.route(
    (url) => url.pathname === "/api/v1/arbeitszeit/tag",
    async (route) => {
      verzoegert += 1;
      await new Promise((fertig) => setTimeout(fertig, 1_500));
      await route.continue();
    },
  );
  const stempel: string[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() === "POST" && anfrage.url().endsWith("/api/v1/arbeitszeit/stempelungen"))
      stempel.push(anfrage.postData() ?? "");
  });
  const angenommen = page.waitForResponse(
    (antwort) =>
      antwort.request().method() === "POST" &&
      antwort.url().endsWith("/api/v1/arbeitszeit/stempelungen"),
  );
  await knopf(page, "stempeln_kommen").click();
  await angenommen;
  // pressed again while the old state still shows: no second Kommen
  await knopf(page, "stempeln_kommen")
    .click({ timeout: 500 })
    .catch(() => undefined);
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
  // the reload after the stamp really was the slow one
  expect(verzoegert).toBeGreaterThan(0);
  expect(stempel).toHaveLength(1);
});

for (const netz of [true, false])
  test(`takes a double tap on Kommen as one, ${netz ? "with" : "without"} a network @phone`, async ({
    page,
    browser,
  }) => {
    await weberMitSandra(page, browser, test.info());
    await page.goto("/");
    const kommen = knopf(page, "stempeln_kommen");
    await expect(kommen).toBeVisible();
    if (!netz) await page.route("**/api/**", (route) => route.abort());
    const feld = await kommen.boundingBox();
    if (!feld) throw new Error("no button to tap");
    const [x, y] = [feld.x + feld.width / 2, feld.y + feld.height / 2];
    await kommen.focus();
    await page.mouse.click(x, y);
    const pause = knopf(page, "stempeln_pause_starten");
    await expect(pause).toBeVisible();
    // the next step now stands where Kommen stood, still held back, and keeps the focus
    await expect(pause).toHaveAttribute("aria-disabled", "true");
    await expect(pause).toBeFocused();
    await page.mouse.click(x, y);
    await page.keyboard.press("Enter");
    // then it opens by itself, and nothing but Kommen was stamped
    await expect(pause).not.toHaveAttribute("aria-disabled", "true");
    await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
    await stempelungenAufklappen(page, t("stempelungen_titel"));
    const liste = page.getByRole("list", { name: t("stempelungen_titel") });
    await expect(liste.getByRole("listitem")).toHaveCount(1);
    await pause.click();
    await expect(page.getByTestId("zustand")).toHaveText(/^In Pause seit/);
  });

test("a stamp the server refuses can be tapped again at once @phone", async ({ page, browser }) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.route("**/api/v1/arbeitszeit/stempelungen", (route) =>
    route.fulfill({ status: 422, json: { fehler: "signatur" } }),
  );
  await knopf(page, "stempeln_kommen").click();
  await expect(page.getByRole("heading", { name: t("offline_abgelehnt_titel") })).toBeVisible();
  await expect(knopf(page, "stempeln_kommen")).not.toHaveAttribute("aria-disabled", "true", {
    timeout: 500,
  });
});

test("a refused stamp shows its time and reason, and leaves the device only when removed @phone", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.route("**/api/v1/arbeitszeit/stempelungen", (route) =>
    route.fulfill({ status: 409, json: { fehler: "abgeschlossen" } }),
  );
  await knopf(page, "stempeln_kommen").click();
  const abgelehnt = page.getByRole("region", { name: t("offline_abgelehnt_titel") });
  await expect(abgelehnt).toBeVisible();
  await page.reload();
  // the day too: the entry may be from last month
  const tag = new Intl.DateTimeFormat("de", {
    timeZone: "Europe/Berlin",
    day: "numeric",
    month: "short",
  }).format(Date.now());
  await expect(abgelehnt).toContainText(tag);
  await expect(abgelehnt).toContainText(
    t("abw_grund_zeile", { grund: t("terminal_grund_abgeschlossen") }),
  );
  await expect(abgelehnt).toContainText(/Kommen am \D+\d+\. /);
  // adding it is refused in a closed month too, so neither place may advise it
  await expect(abgelehnt).toContainText("Gegeneintrag");
  await expect(abgelehnt).not.toContainText("Trag sie");
  // it is final, so Soll asks first; whoever goes back is where they were
  const entfernen = abgelehnt.getByRole("button", { name: t("offline_entfernen") });
  await entfernen.click();
  const dialog = page.getByRole("dialog", { name: t("offline_entfernen") });
  await expect(dialog).toContainText(tag);
  await expect(dialog).toContainText("Gegeneintrag");
  await expect(dialog).not.toContainText("Trag sie");
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(dialog).toHaveCount(0);
  await expect(entfernen).toBeFocused();
  await entfernen.click();
  await dialog.getByRole("button", { name: t("offline_entfernen") }).click();
  await expect(abgelehnt).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  await expect(knopf(page, "stempeln_kommen")).toBeFocused();
  await page.reload();
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(abgelehnt).toHaveCount(0);
});

test("a refusal the app has no words for shows no code @phone", async ({ page, browser }) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await page.route("**/api/v1/arbeitszeit/stempelungen", (route) =>
    route.fulfill({ status: 422, json: { fehler: "ungueltig" } }),
  );
  await knopf(page, "stempeln_kommen").click();
  const abgelehnt = page.getByRole("region", { name: t("offline_abgelehnt_titel") });
  await expect(abgelehnt).toBeVisible();
  await expect(abgelehnt).not.toContainText("ungueltig");
});

test("a double tap on removing a refused stamp takes none away, and each fits its box @phone", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await page.route("**/api/v1/arbeitszeit/stempelungen", (route) =>
    route.fulfill({ status: 422, json: { fehler: "zukunft" } }),
  );
  const eintraege = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: t("offline_entfernen") }) });
  for (const anzahl of [1, 2]) {
    await knopf(page, "stempeln_kommen").click();
    await expect(eintraege).toHaveCount(anzahl);
    await expect(knopf(page, "stempeln_kommen")).not.toHaveAttribute("aria-disabled", "true");
  }
  await eintraege.first().getByRole("button").dblclick();
  // the second click may already hit the backdrop and close the question again
  await page.waitForTimeout(300);
  await expect(eintraege).toHaveCount(2);

  await page.setViewportSize({ width: 320, height: 700 });
  for (const sprache of ["de", "en", "tr", "pl", "uk", "ar"] as const) {
    await page.evaluate((s) => localStorage.setItem("PARAGLIDE_LOCALE", s), sprache);
    await page.reload();
    const texte = messagesOf(sprache);
    const region = page.getByRole("region", { name: texte.offline_abgelehnt_titel ?? "" });
    const knoepfe = region.getByRole("button");
    await expect(knoepfe).toHaveCount(2);
    const ueber = await region.getByRole("listitem").evaluateAll((zeilen) =>
      zeilen.flatMap((zeile) => {
        const rand = zeile.getBoundingClientRect();
        return [...zeile.querySelectorAll("div, div > span, button")]
          .map((teil) => teil.getBoundingClientRect())
          .filter((teil) => teil.left < rand.left || teil.right > rand.right);
      }),
    );
    expect(ueber, sprache).toEqual([]);
    expect((await knoepfe.first().boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});

test("Heute shows what was stamped elsewhere once it is in sight again @phone", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // at the terminal, while the phone was in the pocket
  await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen", { art: "kommen" });
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );
  await expect(knopf(page, "stempeln_pause_starten")).toBeVisible();
  await expect(knopf(page, "stempeln_kommen")).toHaveCount(0);
});

test("a correction that keeps the time sends the stamp's own instant", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  const { zeitpunkt } = await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen", {
    art: "kommen",
  });
  // never at a full minute by chance
  const mitSekunden = zeitpunkt % 60_000 === 0 ? zeitpunkt + 1_000 : zeitpunkt;
  await page.route(
    (url) => url.pathname === "/api/v1/arbeitszeit/tag",
    async (route) => {
      const antwort = await route.fetch();
      const text = (await antwort.text()).replaceAll(String(zeitpunkt), String(mitSekunden));
      await route.fulfill({ response: antwort, body: text });
    },
  );
  await page.goto("/");
  await stempelungenAufklappen(page, t("stempelungen_titel"));
  await page.getByRole("button", { name: /Kommen um \d\d:\d\d ändern/ }).click();
  const dialog = page.getByRole("dialog", { name: t("korrektur_titel_aendern") });
  await dialog.getByLabel(t("korrektur_art")).selectOption("gehen");
  await dialog.getByLabel(t("korrektur_grund")).fill("Vertippt");
  const anfrage = page.waitForRequest((r) => r.method() === "PATCH");
  await dialog.getByRole("button", { name: t("korrektur_speichern") }).click();
  expect((await anfrage).postDataJSON()).toMatchObject({ art: "gehen", zeitpunkt: mitSekunden });
});

test("without the device's queue a failed stamp repeats at once and a double tap counts once @phone", async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  const kommen = knopf(page, "stempeln_kommen");
  await expect(kommen).toBeVisible();
  await page.route("**/api/v1/arbeitszeit/stempelungen", (route) => route.abort());
  await kommen.click();
  await expect(page.getByText(t("stempeln_fehler"))).toBeVisible();
  await expect(kommen).not.toHaveAttribute("aria-disabled", "true", { timeout: 500 });
  await page.unroute("**/api/v1/arbeitszeit/stempelungen");
  await kommen.click();
  await expect(knopf(page, "stempeln_pause_starten")).toHaveAttribute("aria-disabled", "true");
});

test("Gehen by keyboard hands the focus to the next step @phone", async ({ page, browser }) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await knopf(page, "stempeln_kommen").click();
  const gehen = knopf(page, "stempeln_gehen");
  await expect(gehen).toBeVisible();
  await expect(gehen).not.toHaveAttribute("aria-disabled", "true");
  await gehen.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("zustand")).toHaveText(t("stempeln_zustand_aus"));
  await expect(knopf(page, "stempeln_kommen")).toBeFocused();
});

test("shows the employee a correction by the owner: who, what, when and why @phone", async ({
  page,
  browser,
}) => {
  const { jonas } = await weberMitSandra(page, browser, test.info());
  await jonas.goto("/zeiten");
  await jonas.getByLabel(t("zeiten_person")).selectOption({ label: "Sandra Kühn" });
  const tagFeld = jonas.getByLabel(t("zeiten_datum"), { exact: true });
  const heute = await tagFeld.inputValue();
  await jonas.getByRole("button", { name: t("zeiten_vortag") }).click();
  // the page keeps the day shown, date field included, until the day before has loaded; a
  // correction pressed before then is for the day still shown (the next test)
  await expect(tagFeld).not.toHaveValue(heute);

  const nachtragen = async (art: string, uhrzeit: string, grund: string) => {
    await jonas.getByRole("button", { name: t("nachtragen"), exact: true }).click();
    const dialog = jonas.getByRole("dialog", { name: t("korrektur_titel_nachtragen") });
    await dialog.getByLabel(t("korrektur_art")).selectOption({ label: art });
    await dialog.getByLabel(t("korrektur_uhrzeit")).fill(uhrzeit);
    await dialog.getByLabel(t("korrektur_grund")).fill(grund);
    await dialog.getByRole("button", { name: t("korrektur_speichern") }).click();
    await expect(dialog).toBeHidden();
  };
  await nachtragen("Kommen", "07:00", "Handy war leer");
  await nachtragen("Gehen", "14:30", "Handy war leer");
  // 7:30 without a break: the finding with its norm
  await expect(jonas.getByText(t("befund_pause_fehlt", { minuten: "30" }))).toBeVisible();
  await expect(jonas.getByText("Verstoß · § 4 Satz 1 ArbZG")).toBeVisible();

  await jonas
    .getByRole("button", { name: t("stempel_aendern", { art: "Gehen", uhrzeit: "14:30" }) })
    .click();
  const aendern = jonas.getByRole("dialog", { name: t("korrektur_titel_aendern") });
  await aendern.getByRole("button", { name: t("korrektur_speichern") }).click();
  await expect(aendern.getByRole("alert")).toHaveText(t("korrektur_fehler_grund"));
  await aendern.getByLabel(t("korrektur_uhrzeit")).fill("13:30");
  await aendern.getByLabel(t("korrektur_grund")).fill("Arzttermin, früher gegangen");
  await aendern.getByRole("button", { name: t("korrektur_speichern") }).click();
  await expect(aendern).toBeHidden();

  await page.goto("/zeiten");
  await page.getByRole("button", { name: t("zeiten_vortag") }).click();
  const stempel = page.getByRole("list", { name: t("stempelungen_titel") });
  await expect(stempel).toContainText("13:30");
  await expect(stempel).not.toContainText("14:30");
  const aenderungen = page.getByRole("list", { name: t("aenderungen_titel") });
  await expect(aenderungen).toContainText("Jonas Weber hat Gehen 14:30 auf Gehen 13:30 geändert");
  await expect(aenderungen).toContainText("Grund: Arzttermin, früher gegangen");
  await expect(aenderungen).toContainText("Jonas Weber hat Kommen 07:00 nachgetragen");
});

test("a correction names the day on screen while the next one still loads @phone", async ({
  page,
  browser,
}) => {
  const { jonas } = await weberMitSandra(page, browser, test.info());
  await jonas.goto("/zeiten");
  await jonas.getByLabel(t("zeiten_person")).selectOption({ label: "Sandra Kühn" });
  const tagFeld = jonas.getByLabel(t("zeiten_datum"), { exact: true });
  await expect(jonas.getByRole("button", { name: t("nachtragen") })).toBeVisible();
  const heute = await tagFeld.inputValue();
  // the day before loads slowly
  let verzoegert = 0;
  await jonas.route(
    (url) =>
      url.pathname === "/api/v1/arbeitszeit/tag" &&
      (url.searchParams.get("datum") ?? heute) !== heute,
    async (route) => {
      verzoegert += 1;
      await new Promise((fertig) => setTimeout(fertig, 1_500));
      await route.continue();
    },
  );
  await jonas.getByRole("button", { name: t("zeiten_vortag") }).click();
  // pressed before it arrived: the dialog is for the day the page still shows, field and all
  await jonas.getByRole("button", { name: t("nachtragen") }).click();
  const dialog = jonas.getByRole("dialog", { name: t("korrektur_titel_nachtragen") });
  const datumFeld = dialog.getByLabel(t("korrektur_datum"), { exact: true });
  await expect(datumFeld).toBeVisible();
  const [aufSeite, imDialog] = await Promise.all([tagFeld.inputValue(), datumFeld.inputValue()]);
  expect(verzoegert).toBeGreaterThan(0);
  expect(aufSeite).toBe(heute);
  expect(imDialog).toBe(aufSeite);
});

test("lets a person add a forgotten stamp of their own with a reason @phone", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await knopf(page, "stempeln_kommen").click();
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
  await stempelungenAufklappen(page, t("stempelungen_titel"));
  await page.getByRole("button", { name: /Kommen um \d\d:\d\d ändern/ }).click();
  const dialog = page.getByRole("dialog", { name: t("korrektur_titel_aendern") });
  await dialog.getByLabel(t("korrektur_uhrzeit")).fill("00:00");
  await dialog.getByLabel(t("korrektur_grund")).fill("Schon früher angefangen");
  await dialog.getByRole("button", { name: t("korrektur_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("zustand")).toHaveText("Eingestempelt seit 00:00");
  await expect(page.getByRole("list", { name: t("aenderungen_titel") })).toContainText(
    "Grund: Schon früher angefangen",
  );
});

test("frames findings on Heute as Bitte prüfen while running and Verstoß once clocked out @phone", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  const kommen = Date.parse("2027-06-15T06:00:00+02:00");
  const gehen = Date.parse("2027-06-15T13:30:00+02:00");
  await page.route(
    (url) => url.pathname === "/api/v1/arbeitszeit/tag",
    async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (body.stempelungen?.length === 1) {
        body.tag = "2027-06-15";
        body.jetzt = gehen;
        body.umfeld = [{ art: "kommen", zeitpunkt: kommen }];
      } else if (body.stempelungen?.length >= 2) {
        body.tag = "2027-06-15";
        body.jetzt = gehen;
        body.umfeld = [
          { art: "kommen", zeitpunkt: kommen },
          { art: "gehen", zeitpunkt: gehen },
        ];
      }
      await route.fulfill({ response, json: body });
    },
  );
  await page.goto("/");
  await knopf(page, "stempeln_kommen").click();
  await expect(page.getByText(`${t("befund_pruefen")} · § 4 Satz 1 ArbZG`)).toBeVisible();
  await expect(page.getByText(`${t("befund_verstoss")} · § 4 Satz 1 ArbZG`)).toBeHidden();
  await knopf(page, "stempeln_gehen").click();
  await expect(page.getByText(`${t("befund_verstoss")} · § 4 Satz 1 ArbZG`)).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`axe finds nothing on Heute while working and in a correction in ${theme} @phone`, async ({
    page,
    browser,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await weberMitSandra(page, browser, test.info());
    await page.goto("/");
    await knopf(page, "stempeln_kommen").click();
    await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit/);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: t("nachtragen"), exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test.describe("in Arabic", () => {
  test.use({ locale: "ar" });
  const ar = messagesOf("ar");

  test("stamps from right to left, with the norm in German @phone", async ({ page, browser }) => {
    await weberMitSandra(page, browser, test.info());
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.getByRole("button", { name: ar.stempeln_kommen ?? "", exact: true }).click();
    await expect(
      page.getByRole("button", { name: ar.stempeln_pause_starten ?? "", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/· § 4 ArbZG$/)).toBeVisible();
  });
});
