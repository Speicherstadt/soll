/* Heute on a phone: the stopwatch as a row under the stamp buttons (#142) */

import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const PZ = "/api/v1/projektzeit";
const de = messagesOf("de");
const t = (key: string, texte = de) => texte[key] ?? key;

/** "Bad Elbhof" with Montage, booked before with `gebucht`, on the phone of the issue */
const werkstatt = async (page: Page, { gebucht = true, name = "Bad Elbhof" } = {}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await betriebAnlegen(page);
  const { kundeId } = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const projekt = { kundeId, name, farbe: "blau" };
  const { projektId } = await senden(page, "POST", `${PZ}/projekte`, projekt);
  const { taetigkeitId } = await senden(page, "POST", `${PZ}/taetigkeiten`, { name: "Montage" });
  if (gebucht) {
    const ende = Math.floor(Date.now() / 60_000) * 60_000 - 26 * 3_600_000;
    const spanne = { beginn: ende - 3_600_000, ende, notiz: "Vorwand" };
    await senden(page, "POST", `${PZ}/buchungen`, { projektId, taetigkeitId, ...spanne });
  }
  return { projektId, taetigkeitId, kundeId };
};

const archivieren = async (page: Page, ziel: string) => {
  const antwort = await page.request.fetch(`${PZ}/${ziel}`, {
    method: "PATCH",
    data: { archiviert: true },
    headers: { origin: "http://localhost:5178" },
  });
  expect(antwort.ok()).toBe(true);
};

const zeile = (page: Page, texte = de) =>
  page.getByRole("region", { name: t("stoppuhr_zeile", texte) });
const in_ = (ort: Page | Locator, key: string, texte = de) =>
  ort.getByRole("button", { name: t(key, texte), exact: true });
const frei = (knopf: Locator) => expect(knopf).not.toHaveAttribute("aria-disabled", "true");

/** The starts and stops the page sends */
const schreibt = (page: Page) => {
  const liste: { pfad: string; body: unknown }[] = [];
  page.on("request", (anfrage) => {
    const { pathname } = new URL(anfrage.url());
    if (anfrage.method() === "POST" && pathname.startsWith(PZ))
      liste.push({ pfad: pathname.slice(PZ.length), body: anfrage.postDataJSON() });
  });
  return liste;
};

/** Seen without scrolling: on the first screen and above the tab bar */
const ohneScrollen = async (page: Page, ort: Locator, texte = de) => {
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const leiste = page.getByRole("navigation", { name: t("nav_bereiche", texte) });
  const [feld, unten] = await Promise.all([ort.boundingBox(), leiste.boundingBox()]);
  if (!feld || !unten) throw new Error("not on the page");
  expect(feld.y).toBeGreaterThanOrEqual(0);
  expect(feld.y + feld.height).toBeLessThanOrEqual(unten.y);
};

test.beforeEach(({ isMobile }) => test.skip(!isMobile, "the row is for phones"));

test("one tap after Kommen starts what was booked last, nothing starts without it @phone", async ({
  page,
}) => {
  const { projektId, taetigkeitId } = await werkstatt(page);
  const gesendet = schreibt(page);
  await page.goto("/");
  await expect(in_(page, "stempeln_kommen")).toBeVisible();
  await expect(page.getByRole("form", { name: t("stoppuhr_neu") })).toBeVisible();
  // not stamped in, nothing runs: no offer
  await expect(zeile(page)).toHaveCount(0);

  await in_(page, "stempeln_kommen").click();
  await expect(zeile(page)).toContainText("Bad ElbhofMontage");
  await expect(zeile(page)).toContainText(t("stoppuhr_zuletzt"));
  await frei(in_(zeile(page), "stoppuhr_starten"));
  expect(gesendet).toEqual([]);
  // Kommen gave way to the next step; it stays the only filled button
  await ohneScrollen(page, zeile(page));

  await in_(zeile(page), "stoppuhr_starten").click();
  await expect(in_(zeile(page), "stoppuhr_stoppen")).toBeVisible();
  expect(gesendet).toEqual([{ pfad: "/stoppuhr/start", body: { projektId, taetigkeitId } }]);
  await expect(zeile(page)).toContainText(/0:0[01]:\d{2}/);
  // begun in the minute of the Kommen, it belongs to the shift
  await expect(page.getByRole("row", { name: /Bad Elbhof/ })).not.toContainText(
    t("stoppuhr_ohne_schicht"),
  );
  // a hint with its norm is no part of what folds away
  await expect(page.getByText(/· § 4 ArbZG$/)).toBeVisible();
  const gefuellt = await page
    .locator("main button")
    .evaluateAll(
      (alle) =>
        alle.filter((k) => k.classList.contains("bg-primary") && k.checkVisibility()).length,
    );
  expect(gefuellt).toBe(1);
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations, farben).toEqual([]);
  }
});

test("switches from the row without scrolling @phone", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  await in_(zeile(page), "stoppuhr_starten").click();
  const wechseln = in_(zeile(page), "stoppuhr_wechseln");
  await frei(wechseln);
  await ohneScrollen(page, wechseln);
  await wechseln.click();
  const dialog = page.getByRole("dialog", { name: t("stoppuhr_wechseln") });
  await dialog
    .getByLabel(t("stoppuhr_auftrag"))
    .selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: t("taetigkeit_fahrt") });

  // a refusal stays in the dialog
  await page.route("**/stoppuhr/start", (route) => route.abort(), { times: 1 });
  await in_(dialog, "stoppuhr_wechseln").click();
  await expect(dialog.getByRole("alert")).toHaveText(t("fehler_netz"));
  await in_(dialog, "stoppuhr_wechseln").click();
  await expect(dialog).toBeHidden();
  await expect(zeile(page)).toContainText(`${t("stoppuhr_ohne_auftrag")}${t("taetigkeit_fahrt")}`);
  await expect(wechseln).toBeFocused();
  // the dialog closed over the stamp buttons: a second tap there stamps nothing
  await expect(in_(page, "stempeln_gehen")).toHaveAttribute("aria-disabled", "true");
  await frei(in_(page, "stempeln_gehen"));
});

test("no second tap on a stamp or on the row presses what took its place @phone", async ({
  page,
}) => {
  await werkstatt(page);
  const gesendet = schreibt(page);
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  const starten = in_(zeile(page), "stoppuhr_starten");
  // the row rests with the stamp buttons
  await expect(starten).toHaveAttribute("aria-disabled", "true");
  await starten.click({ force: true });
  await frei(starten);
  expect(gesendet).toEqual([]);

  const doppelt = async (knopf: Locator, danach: Locator) => {
    const feld = await knopf.boundingBox();
    if (!feld) throw new Error("no button to tap");
    const [x, y] = [feld.x + feld.width / 2, feld.y + feld.height / 2];
    await page.mouse.click(x, y);
    await expect(danach).toHaveAttribute("aria-disabled", "true");
    await page.mouse.click(x, y);
    // the same button took the new meaning, with the focus on it
    await expect(danach).toBeFocused();
    await page.keyboard.press("Enter");
    await frei(danach);
  };
  const stoppen = in_(zeile(page), "stoppuhr_stoppen");
  await doppelt(starten, stoppen);
  expect(gesendet.map(({ pfad }) => pfad)).toEqual(["/stoppuhr/start"]);
  await doppelt(stoppen, starten);
  expect(gesendet.map(({ pfad }) => pfad)).toEqual(["/stoppuhr/start", "/stoppuhr/stopp"]);
});

test("Gehen leaves a running booking in sight, and a break offers none @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  await expect(zeile(page)).toBeVisible();
  await in_(page, "stempeln_pause_starten").click();
  await expect(in_(page, "stempeln_pause_beenden")).toBeVisible();
  await expect(zeile(page)).toHaveCount(0);
  await in_(page, "stempeln_pause_beenden").click();
  await in_(zeile(page), "stoppuhr_starten").click();
  await in_(page, "stempeln_gehen").click();
  await expect(in_(page, "stempeln_kommen")).toBeVisible();
  const stoppen = in_(zeile(page), "stoppuhr_stoppen");
  await frei(stoppen);
  await stoppen.focus();
  await page.keyboard.press("Enter");
  // the row goes with it: the page takes the focus, so the keyboard does not start over
  await expect(zeile(page)).toHaveCount(0);
  await expect(page.locator("main")).toBeFocused();
});

for (const grund of ["none booked", "order archived", "activity archived", "customer archived"])
  test(`offers only the choice: ${grund} @phone`, async ({ page }) => {
    const { projektId, taetigkeitId, kundeId } = await werkstatt(page, {
      gebucht: grund !== "none booked",
    });
    const ziel = {
      "order archived": `projekte/${projektId}`,
      "activity archived": `taetigkeiten/${taetigkeitId}`,
      "customer archived": `kunden/${kundeId}`,
    }[grund];
    if (ziel) {
      await archivieren(page, ziel);
    }
    await page.goto("/");
    await in_(page, "stempeln_kommen").click();
    const waehlen = in_(zeile(page), "stoppuhr_waehlen");
    await expect(waehlen).toBeVisible();
    await expect(in_(zeile(page), "stoppuhr_starten")).toHaveCount(0);
    await frei(waehlen);
    await waehlen.click();
    const dialog = page.getByRole("dialog", { name: t("stoppuhr_neu") });
    await expect(in_(dialog, "stoppuhr_starten")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(waehlen).toBeFocused();
  });

test("without a network the tap says so and books nothing, like the stopwatch @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  await expect(page.getByRole("form", { name: t("stoppuhr_neu") })).toBeVisible();
  await page.route("**/api/**", (route) => route.abort());
  await in_(page, "stempeln_kommen").click();
  const starten = in_(zeile(page), "stoppuhr_starten");
  await starten.click();
  await expect(zeile(page).getByRole("alert")).toHaveText(t("fehler_netz"));
  // it can be tapped again at once, and works when the network is back
  await expect(starten).not.toHaveAttribute("aria-disabled", "true", { timeout: 500 });
  await page.unroute("**/api/**");
  await starten.click();
  await expect(in_(zeile(page), "stoppuhr_stoppen")).toBeVisible();
  await expect(zeile(page).getByRole("alert")).toHaveCount(0);
});

// NETZ=1: needs the browser's change to offline
test("the buttons rest as the card of a waiting stamp goes, then a tap counts @phone", async ({
  page,
  context,
}) => {
  await werkstatt(page);
  const gesendet = schreibt(page);
  await page.goto("/");
  await expect(page.getByRole("form", { name: t("stoppuhr_neu") })).toBeVisible();
  await context.setOffline(true);
  await in_(page, "stempeln_kommen").click();
  await expect(page.getByTestId("wartend")).toBeVisible();
  await frei(in_(zeile(page), "stoppuhr_starten"));
  const gehen = in_(page, "stempeln_gehen");
  const feld = await gehen.boundingBox();
  if (!feld) throw new Error("no Gehen");
  await context.setOffline(false);
  await expect(page.getByTestId("wartend")).toHaveCount(0);
  // the finger was on its way to Gehen, where Starten stands now
  await page.mouse.click(feld.x + feld.width / 4, feld.y + feld.height / 2);
  await expect(gehen).toHaveAttribute("aria-disabled", "true");
  await frei(gehen);
  expect(gesendet).toEqual([]);
  await gehen.click();
  await expect(page.getByTestId("zustand")).toHaveText(t("stempeln_zustand_aus"));
});

test("the day counting on moves nothing, so no button rests @phone", async ({ page }) => {
  await page.clock.install();
  await werkstatt(page);
  await page.goto("/");
  await expect(in_(page, "stempeln_kommen")).toBeVisible();
  // the card of a waiting stamp stands above the buttons all the while
  await page.route("**/api/**", (route) => route.abort());
  await in_(page, "stempeln_kommen").click();
  await expect(page.getByTestId("wartend")).toBeVisible();
  const gehen = in_(page, "stempeln_gehen");
  await expect(gehen).toBeVisible();
  await page.clock.runFor(3_000);
  await frei(gehen);
  await gehen.evaluate((knopf) => {
    const merken = () => knopf.setAttribute("data-geruht", "");
    new MutationObserver(merken).observe(knopf, { attributeFilter: ["aria-disabled"] });
  });
  // Heute counts on every 15 s and tries to send every 30 s
  await page.clock.runFor(40_000);
  await expect(gehen).toBeVisible();
  await expect(gehen).not.toHaveAttribute("data-geruht");
});

test("cuts off a long order, never the activity it books @phone", async ({ page }) => {
  const name = "Mehrfamilienhausfassadensanierung Elbhof, Bauabschnitt Nord, Haus 4 bis 9";
  await werkstatt(page, { name });
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  const ganz = async (ort: Locator) => {
    const text = ort.getByText("Montage").last();
    await expect(text).toBeVisible();
    expect(await text.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    expect(await text.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  };
  await ganz(zeile(page));
  await in_(zeile(page), "stoppuhr_starten").click();
  await expect(in_(zeile(page), "stoppuhr_stoppen")).toBeVisible();
  await ganz(zeile(page));
  await ganz(page.getByTestId("stoppuhr-karte"));
});

for (const [was, pfad] of [
  ["order", "projekte"],
  ["customer", "kunden"],
  ["activity", "taetigkeiten"],
] as const)
  test(`a start refused as the ${was} is archived takes the offer away @phone`, async ({
    page,
  }) => {
    const ids = await werkstatt(page);
    await page.goto("/");
    await in_(page, "stempeln_kommen").click();
    const starten = in_(zeile(page), "stoppuhr_starten");
    await frei(starten);
    const id = { projekte: ids.projektId, kunden: ids.kundeId, taetigkeiten: ids.taetigkeitId };
    await archivieren(page, `${pfad}/${id[pfad]}`);
    await starten.click();
    await expect(zeile(page).getByRole("alert")).toHaveText(t("fehler_archiviert"));
    await expect(starten).toHaveCount(0);
    // nor do the selects offer it
    const formular = page.getByRole("form", { name: t("stoppuhr_neu") });
    const auswahl = formular.getByLabel(
      t(pfad === "taetigkeiten" ? "stoppuhr_taetigkeit" : "stoppuhr_auftrag"),
    );
    const name = pfad === "taetigkeiten" ? "Montage" : "Bad Elbhof";
    await expect(auswahl.getByRole("option", { name, exact: true })).toHaveCount(0);
  });

test("a refusal goes as what runs changes, and is there for a stop too late @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  const starten = in_(zeile(page), "stoppuhr_starten");
  await frei(starten);
  await page.route("**/stoppuhr/start", (route) => route.abort(), { times: 1 });
  await starten.click();
  const meldung = zeile(page).getByRole("alert");
  await expect(meldung).toHaveText(t("fehler_netz"));
  // started in the card below instead
  await in_(page.getByRole("form", { name: t("stoppuhr_neu") }), "stoppuhr_starten").click();
  const stoppen = in_(zeile(page), "stoppuhr_stoppen");
  await expect(stoppen).toBeVisible();
  await expect(meldung).toHaveCount(0);
  // stopped on another device: the row says so although what runs changes with it
  await senden(page, "POST", `${PZ}/stoppuhr/stopp`, {});
  await stoppen.click();
  await expect(starten).toBeVisible();
  await expect(meldung).toHaveText(t("buchung_fehler_laeuft_nicht"));
});

test("a second tap on a refused start does not book the order in its place @phone", async ({
  page,
}) => {
  const { projektId, taetigkeitId, kundeId } = await werkstatt(page);
  const heizung = { kundeId, name: "Heizung Kuhn", farbe: "blau" };
  const { projektId: davor } = await senden(page, "POST", `${PZ}/projekte`, heizung);
  const ende = Math.floor(Date.now() / 60_000) * 60_000 - 30 * 3_600_000;
  const spanne = { beginn: ende - 3_600_000, ende, notiz: "" };
  await senden(page, "POST", `${PZ}/buchungen`, { projektId: davor, taetigkeitId, ...spanne });
  await page.goto("/");
  const starten = in_(page.getByRole("form", { name: t("stoppuhr_neu") }), "stoppuhr_starten");
  await expect(starten).toBeVisible();
  const gesendet = schreibt(page);
  await archivieren(page, `projekte/${projektId}`);
  await starten.click();
  await expect(page.getByText(t("fehler_archiviert"))).toBeVisible();
  await starten.click({ force: true });
  await page.waitForTimeout(1_000);
  expect(gesendet).toMatchObject([{ pfad: "/stoppuhr/start", body: { projektId } }]);
});

test("a refusal from before the break is gone after it @phone", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  await frei(in_(zeile(page), "stoppuhr_starten"));
  await page.route("**/stoppuhr/start", (route) => route.abort(), { times: 1 });
  await in_(zeile(page), "stoppuhr_starten").click();
  await expect(zeile(page).getByRole("alert")).toBeVisible();
  await in_(page, "stempeln_pause_starten").click();
  await frei(in_(page, "stempeln_pause_beenden"));
  await in_(page, "stempeln_pause_beenden").click();
  await expect(zeile(page)).toBeVisible();
  await expect(zeile(page).getByRole("alert")).toHaveCount(0);
});

test("a stopwatch that does not load holds up no stamp @phone", async ({ page }) => {
  await werkstatt(page);
  await page.route(`**${PZ}/stoppuhr`, () => undefined);
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  await expect(in_(page, "stempeln_gehen")).toBeVisible();
  await expect(zeile(page)).toHaveCount(0);
});

test("the stamps fold and open by keyboard, a correction keeps them open @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  await expect(page.getByText(t("stempelungen_keine"))).toBeVisible();
  await in_(page, "stempeln_kommen").click();
  const kopf = page.locator("summary", { hasText: t("stempelungen_titel") });
  await expect(kopf).toHaveText(`${t("stempelungen_titel")}1`);
  expect((await kopf.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  const liste = page.getByRole("list", { name: t("stempelungen_titel") });
  await expect(liste).toHaveCount(0);
  await kopf.focus();
  await page.keyboard.press("Enter");
  await expect(liste.getByRole("listitem")).toHaveCount(1);
  await liste.getByRole("button", { name: /^Kommen um \d\d:\d\d ändern$/ }).click();
  const dialog = page.getByRole("dialog", { name: t("korrektur_titel_aendern") });
  await dialog.getByLabel(t("korrektur_uhrzeit")).fill("00:00");
  await dialog.getByLabel(t("korrektur_grund")).fill("Schon früher angefangen");
  await in_(dialog, "korrektur_speichern").click();
  await expect(liste).toContainText("00:00");
});

test("without project time the stamps stay unfolded and there is no row @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, {
    beschaeftigte: true,
    schichten: false,
    kunden: false,
    stempelort: false,
  });
  await page.goto("/");
  await in_(page, "stempeln_kommen").click();
  await expect(
    page.getByRole("list", { name: t("stempelungen_titel") }).getByRole("listitem"),
  ).toHaveCount(1);
  await expect(zeile(page)).toHaveCount(0);
});

for (const locale of ["de", "en", "tr", "pl", "uk", "ar"])
  test.describe(`in ${locale}`, () => {
    test.use({ locale });
    const texte = messagesOf(locale);

    test("the row fits 320 px with targets of 44 px @phone", async ({ page }) => {
      await werkstatt(page, { name: "Mehrfamilienhausfassadensanierung Elbhof" });
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto("/");
      const passt = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          320,
        );
        const ort = await zeile(page, texte).boundingBox();
        for (const knopf of await zeile(page, texte).getByRole("button").all()) {
          const feld = await knopf.boundingBox();
          if (!ort || !feld) throw new Error("not on the page");
          expect(feld.height).toBeGreaterThanOrEqual(44);
          expect(feld.x).toBeGreaterThanOrEqual(ort.x);
          expect(feld.x + feld.width).toBeLessThanOrEqual(ort.x + ort.width);
          expect(await knopf.evaluate((k) => k.scrollWidth - k.clientWidth)).toBeLessThanOrEqual(0);
        }
      };
      await in_(page, "stempeln_kommen", texte).click();
      await expect(zeile(page, texte)).toBeVisible();
      await passt();
      await in_(zeile(page, texte), "stoppuhr_starten", texte).click();
      await expect(in_(zeile(page, texte), "stoppuhr_stoppen", texte)).toBeVisible();
      await passt();
    });
  });
