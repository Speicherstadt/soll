import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { plusTage, wochenbeginn, wochentag } from "../packages/arbeitszeit/src/kalender/tag.ts";
import { beginnInBerlin, tagInBerlin } from "../packages/arbeitszeit/src/kalender/zeit.ts";
import {
  betriebAnlegen,
  einladungAnnehmen,
  imVormonat,
  senden,
  zweiterBrowser,
} from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

// A business without employees (BAULISTE.md S-603): project time only, until the first employed
// person joins; then working time is on and the owner reads why
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

const FREELANCER = { beschaeftigte: false, schichten: false, kunden: true, stempelort: false };

/** A business of one starts with the fixed activities hidden (#147): shows the two used here */
const festeEinblenden = async (page: Page) => {
  for (const id of ["fahrt", "lager"])
    await senden(page, "PATCH", `/api/v1/projektzeit/taetigkeiten/${id}`, { archiviert: false });
};

/** The names of the links of the navigation: the sidebar at the desktop, the tab bar on a phone */
const navigation = (page: Page) =>
  page.getByRole("navigation", { name: t("nav_bereiche") }).getByRole("link");

test("a business without employees shows project time only, also at its addresses @phone", async ({
  page,
  isMobile,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  await expect(page.getByRole("region", { name: t("stoppuhr_titel") })).toBeVisible();
  await expect(navigation(page)).toHaveText(
    isMobile
      ? [t("nav_heute"), t("nav_projekte"), t("nav_mehr")]
      : [t("nav_heute"), t("nav_projekte"), t("nav_auswertungen"), t("nav_einstellungen")],
  );
  for (const pfad of ["/zeiten", "/monat", "/abwesenheiten", "/dienstplan"]) {
    await page.goto(pfad);
    await expect(page, pfad).toHaveURL(/localhost:5178\/$/);
  }
  await page.goto("/projekte");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("nav_projekte"));
});

test("a business of one sees its own booked hours on Auswertungen, no team hint or switch (#146) @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  const PZ = "/api/v1/projektzeit";
  const { kundeId } = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const { projektId } = await senden(page, "POST", `${PZ}/projekte`, { kundeId, name: "Website" });
  const design = await senden(page, "POST", `${PZ}/taetigkeiten`, { name: "Design" });
  // an own one: a business of one starts with the fixed activities hidden (#147)
  const anfahrt = await senden(page, "POST", `${PZ}/taetigkeiten`, {
    name: "Anfahrt",
    abrechenbar: false,
  });
  for (const [projekt, taetigkeitId, von, bis] of [
    [projektId, design.taetigkeitId, 7, 10],
    [null, anfahrt.taetigkeitId, 10, 11],
  ])
    await senden(page, "POST", `${PZ}/buchungen`, {
      projektId: projekt,
      taetigkeitId,
      beginn: imVormonat(von),
      ende: imVormonat(bis),
    });

  await page.goto("/auswertungen");
  const bereich = page.getByRole("region", { name: t("auslastung_gebucht_titel") });
  // the running month comes first, nothing is booked in it yet
  await expect(bereich.getByText("0:00", { exact: true })).toHaveCount(3);
  await bereich.getByRole("button", { name: t("monat_vormonat") }).click();
  await expect(bereich.getByText("4:00", { exact: true })).toBeVisible();
  await expect(bereich.getByText("3:00", { exact: true })).toBeVisible();
  await expect(bereich.getByText("1:00", { exact: true })).toBeVisible();
  await expect(bereich).toContainText(t("auslastung_prozent").replace("{prozent}", "75"));

  const seite = page.getByRole("main");
  await expect(seite).not.toContainText(/Zu wenige Personen|BetrVG|Betriebsrat/);
  await expect(seite.getByRole("checkbox")).toHaveCount(0);
  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }
});

const PZ = "/api/v1/projektzeit";

/**
 * A booking of up to half an hour that ends now, begun today in Berlin, on the order "Bad Elbhof";
 * and one on the Sunday before this week, which the week must not count
 */
const mitBuchungen = async (page: Page) => {
  // in the first minute of the day nothing of today can be booked yet: wait it out
  test.setTimeout(120_000);
  await expect
    .poll(() => Date.now() - beginnInBerlin(tagInBerlin(Date.now())), { timeout: 65_000 })
    .toBeGreaterThanOrEqual(60_000);
  const ende = Math.floor(Date.now() / 60_000) * 60_000;
  const heute = tagInBerlin(ende);
  const minuten = Math.min(30, (ende - beginnInBerlin(heute)) / 60_000);
  await festeEinblenden(page);
  const { kundeId } = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const auftrag = { kundeId, name: "Bad Elbhof" };
  const { projektId } = await senden(page, "POST", `${PZ}/projekte`, auftrag);
  const buchen = (beginn: number, bis: number) =>
    senden(page, "POST", `${PZ}/buchungen`, {
      projektId,
      taetigkeitId: "fahrt",
      beginn,
      ende: bis,
    });
  await buchen(ende - minuten * 60_000, ende);
  const sonntag = beginnInBerlin(plusTage(wochenbeginn(heute), -1));
  await buchen(sonntag, sonntag + 60 * 60_000);
  return { heute, dauer: `0:${String(minuten).padStart(2, "0")}` };
};

test("Heute gives a business of one the whole width and the running week @phone", async ({
  page,
}, info) => {
  await betriebAnlegen(page, FREELANCER);
  const { heute, dauer } = await mitBuchungen(page);
  await page.goto("/");
  const stoppuhr = page.getByRole("region", { name: t("stoppuhr_titel") });
  const woche = page.getByRole("region", { name: t("heute_woche") });
  await expect(woche).toBeVisible();

  // the stopwatch fills the page, and is there once: no stamp button, no short row (#142)
  const breite = await page.getByRole("main").evaluate((main) => {
    const stil = getComputedStyle(main);
    return (
      main.clientWidth - Number.parseFloat(stil.paddingLeft) - Number.parseFloat(stil.paddingRight)
    );
  });
  expect((await stoppuhr.boundingBox())?.width).toBeCloseTo(breite, 0);
  await expect(page.getByTestId("stoppuhr-karte")).toHaveCount(1);
  await expect(page.getByRole("button", { name: t("stoppuhr_starten") })).toHaveCount(1);
  await expect(page.getByRole("main")).not.toContainText(t("nav_projekte"));

  // seven days from Monday; last week's Sunday is in none of them, nor in the sum
  const tage = woche.getByRole("button");
  await expect(tage).toHaveCount(7);
  await expect(woche.getByTestId("woche-summe")).toHaveText(dauer);
  const stelle = (wochentag(heute) + 6) % 7;
  const [tagHeute, tagFrei] = [tage.nth(stelle), tage.nth(stelle === 6 ? 0 : 6)];
  await expect(tagHeute).toContainText(dauer);
  await expect(tagFrei).toContainText("0:00");
  await expect(tagHeute).toHaveAttribute("aria-pressed", "true");

  // a day by tap, back by keyboard: its bookings below, the day marked, the focus stays
  const zeile = stoppuhr.getByRole("row", { name: /Bad Elbhof/ });
  await expect(zeile).toHaveCount(1);
  await tagFrei.click();
  await expect(stoppuhr.getByText(t("stoppuhr_leer"))).toBeVisible();
  await expect(tagFrei).toHaveAttribute("aria-pressed", "true");
  await expect(tagHeute).toHaveAttribute("aria-pressed", "false");
  await tagHeute.focus();
  await page.keyboard.press("Enter");
  await expect(zeile).toHaveCount(1);
  await expect(tagHeute).toHaveAttribute("aria-pressed", "true");
  await expect(tagHeute).toBeFocused();

  for (const colorScheme of ["light", "dark"] as const) {
    await thema(page, colorScheme);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`solo-${colorScheme}.png`), fullPage: true });
  }
});

test("the days of the week stay wide enough for a finger at 320 px, also in Arabic @phone", async ({
  page,
}, info) => {
  await betriebAnlegen(page, FREELANCER);
  await mitBuchungen(page);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const sprache of ["de", "ar"] as const) {
    await page.addInitScript((wert) => localStorage.setItem("PARAGLIDE_LOCALE", wert), sprache);
    await page.goto("/");
    const name = messagesOf(sprache).heute_woche ?? "";
    const tage = page.getByRole("region", { name }).getByRole("button");
    await expect(tage).toHaveCount(7);
    for (const tag of await tage.all()) {
      const flaeche = await tag.boundingBox();
      expect(flaeche?.width, sprache).toBeGreaterThanOrEqual(44);
      expect(flaeche?.height, sprache).toBeGreaterThanOrEqual(44);
      expect(await tag.evaluate((knopf) => knopf.scrollWidth <= knopf.clientWidth)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.screenshot({ path: info.outputPath(`solo-320-${sprache}.png`), fullPage: true });
  }
});

test("the week says that the running booking counts once it is stopped @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  const { dauer } = await mitBuchungen(page);
  await page.goto("/");
  const woche = page.getByRole("region", { name: t("heute_woche") });
  await expect(woche.getByTestId("woche-summe")).toHaveText(dauer);
  await expect(woche).not.toContainText(t("heute_woche_laufend"));
  await page.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(woche).toContainText(t("heute_woche_laufend"));
  await expect(woche.getByTestId("woche-summe")).toHaveText(dauer);
  await page.getByRole("button", { name: t("stoppuhr_stoppen") }).click();
  await expect(woche).not.toContainText(t("heute_woche_laufend"));
});

const wochenKarte = (page: Page) => page.getByRole("region", { name: t("heute_woche") });

test("the stopwatch does not wait for the week @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await page.route(`**${PZ}/auswertung?*`, () => new Promise(() => {}));
  await page.goto("/");
  await expect(page.getByRole("button", { name: t("stoppuhr_starten") })).toBeVisible();
  await expect(page.getByLabel(t("stoppuhr_tag"), { exact: true })).toBeVisible();
});

test("a day that does not load leaves the week and the running stopwatch @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await festeEinblenden(page);
  await page.goto("/");
  await page.getByRole("button", { name: t("stoppuhr_starten") }).click();
  const stoppen = page.getByRole("button", { name: t("stoppuhr_stoppen") });
  await expect(stoppen).toBeVisible();
  await page.route(`**${PZ}/stoppuhr?tag=*`, (route) => route.abort());
  // a day of this week that is not today
  const tage = wochenKarte(page).getByRole("button");
  const stelle = (wochentag(tagInBerlin(Date.now())) + 6) % 7;
  const anderer = tage.nth(stelle === 0 ? 1 : 0);
  await anderer.click();
  await expect(page.getByRole("alert")).toHaveText(t("laden_fehler"));
  await expect(anderer).toHaveAttribute("aria-pressed", "true");
  // the running booking is today's, it is not shown as the other day's
  await expect(page.getByRole("row")).toHaveCount(0);
  await stoppen.click();
  await expect(page.getByText(t("stoppuhr_steht"))).toBeVisible();
  await tage.nth(stelle).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(tage.nth(stelle)).toHaveAttribute("aria-pressed", "true");
});

test("a page left open goes on with the new day, also after a tap on today @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await page.clock.install({ time: new Date() });
  // the server's clock moves on with the browser's: a week later it answers with that day
  const spaeter = { ms: 0 };
  await page.route(`**${PZ}/stoppuhr`, async (route) => {
    const antwort = await route.fetch();
    const tag = await antwort.json();
    const jetzt = tag.jetzt + spaeter.ms;
    await route.fulfill({ response: antwort, json: { ...tag, jetzt, tag: tagInBerlin(jetzt) } });
  });
  await page.goto("/");
  const tage = wochenKarte(page).getByRole("button");
  const gewaehlt = wochenKarte(page).locator('button[aria-pressed="true"]');
  await expect(gewaehlt).toHaveCount(1);
  // another day, then today again
  const stelle = (wochentag(tagInBerlin(Date.now())) + 6) % 7;
  await tage.nth(stelle === 0 ? 1 : 0).click();
  await expect(tage.nth(stelle)).toHaveAttribute("aria-pressed", "false");
  await tage.nth(stelle).click();
  await expect(tage.nth(stelle)).toHaveAttribute("aria-pressed", "true");

  spaeter.ms = 7 * 24 * 60 * 60_000;
  await page.clock.fastForward(spaeter.ms);
  const montag = plusTage(wochenbeginn(tagInBerlin(Date.now())), 7);
  await expect(tage.first()).toContainText(String(Number(montag.slice(-2))));
  await expect(tage.nth(stelle)).toHaveAttribute("aria-pressed", "true");
  await expect(gewaehlt).toHaveCount(1);
  await expect(page.getByLabel(t("stoppuhr_tag"), { exact: true })).toHaveValue(
    plusTage(tagInBerlin(Date.now()), 7),
  );
  // the page may be asking again right now: an answer still under way would fail the run
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

const karte = (page: Page) => page.getByTestId("stoppuhr-karte");
const starten = (page: Page, taetigkeitId: string) =>
  senden(page, "POST", `${PZ}/stoppuhr/start`, { projektId: null, taetigkeitId });
/** Within the app, without loading the page again */
const wechseln = async (page: Page, bereich: "nav_heute" | "nav_projekte") => {
  await navigation(page)
    .filter({ hasText: t(bereich) })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t(bereich));
};

for (const laeuft of [false, true])
  test(`coming to Heute from another page and back shows the stopwatch, ${laeuft ? "running" : "idle"} @phone`, async ({
    page,
  }) => {
    await betriebAnlegen(page, FREELANCER);
    await festeEinblenden(page);
    if (laeuft) await starten(page, "fahrt");
    await page.goto("/projekte");
    await wechseln(page, "nav_heute");
    await expect(karte(page)).toBeVisible();
    await expect(wochenKarte(page).getByRole("button")).toHaveCount(7);
    await wechseln(page, "nav_projekte");
    await wechseln(page, "nav_heute");
    await expect(karte(page)).toBeVisible();
    await expect(wochenKarte(page).getByRole("button")).toHaveCount(7);
  });

test("coming to Heute after a stop in the bar shows the stopwatch @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await festeEinblenden(page);
  await starten(page, "fahrt");
  await page.goto("/projekte");
  const leiste = page.getByRole("region", { name: t("stoppuhr_leiste") });
  await leiste.getByRole("button", { name: t("stoppuhr_stoppen") }).click();
  await expect(leiste).toHaveCount(0);
  await wechseln(page, "nav_heute");
  await expect(karte(page)).toBeVisible();
});

test("a day of the week shows what runs now, switched on another device @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await festeEinblenden(page);
  await starten(page, "fahrt");
  await page.goto("/");
  await expect(karte(page)).toContainText(t("taetigkeit_fahrt"));
  await starten(page, "lager");
  const stelle = (wochentag(tagInBerlin(Date.now())) + 6) % 7;
  await wochenKarte(page)
    .getByRole("button")
    .nth(stelle === 0 ? 1 : 0)
    .click();
  await expect(page.getByText(t("stoppuhr_leer"))).toBeVisible();
  await expect(karte(page)).toContainText(t("taetigkeit_lager"));
});

test("a device's clock a week ahead does not move the week @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await page.clock.install({ time: new Date(Date.now() + 7 * 24 * 60 * 60_000) });
  await page.goto("/");
  const montag = wochenbeginn(tagInBerlin(Date.now()));
  await expect(wochenKarte(page).getByRole("button").first()).toContainText(
    String(Number(montag.slice(-2))),
  );
});

test("a chosen day keeps the half filled form @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await festeEinblenden(page);
  await senden(page, "POST", `${PZ}/stoppuhr/start`, { projektId: null, taetigkeitId: "fahrt" });
  await senden(page, "POST", `${PZ}/stoppuhr/stopp`, {});
  await page.goto("/");
  const form = page.getByRole("form", { name: t("stoppuhr_neu") });
  const datum = page.getByLabel(t("stoppuhr_tag"), { exact: true });
  const art = form.getByLabel(t("stoppuhr_taetigkeit"));
  await art.selectOption({ label: t("taetigkeit_lager") });
  await form.getByLabel(t("stoppuhr_notiz")).fill("Regal");
  await datum.fill(plusTage(tagInBerlin(Date.now()), -1));
  // yesterday has answered: nothing booked there
  await expect(page.getByText(t("stoppuhr_leer"))).toBeVisible();
  await expect(form.getByLabel(t("stoppuhr_notiz"))).toHaveValue("Regal");
  await expect(art.locator("option:checked")).toHaveText(t("taetigkeit_lager"));
});

test("the day below does not jump as the week comes @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  const tor: { auf?: () => void } = {};
  const warten = new Promise<void>((auf) => {
    tor.auf = auf;
  });
  await page.route(`**${PZ}/auswertung?*`, async (route) => {
    await warten;
    await route.continue();
  });
  await page.goto("/");
  const datum = page.getByLabel(t("stoppuhr_tag"), { exact: true });
  const woche = page.getByRole("region", { name: t("heute_woche") });
  await expect(datum).toBeVisible();
  const vorher = (await datum.boundingBox())?.y ?? 0;
  tor.auf?.();
  await expect(woche.getByRole("button")).toHaveCount(7);
  const nachher = (await datum.boundingBox())?.y ?? 0;
  expect(Math.abs(nachher - vorher)).toBeLessThanOrEqual(8);
});

test("the first employee switches working time on and the owner reads why @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  const hinweis = page.getByRole("region", { name: t("pflicht_hinweis_titel") });
  const woche = page.getByRole("region", { name: t("heute_woche") });
  const kommen = page.getByRole("button", { name: t("stempeln_kommen"), exact: true });
  await expect(woche).toBeVisible();
  await expect(kommen).toHaveCount(0);
  await expect(hinweis).toHaveCount(0);

  const ole = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, ole, "Ole Jensen");
  await ole.close();

  await page.reload();
  await expect(hinweis).toBeVisible();
  await expect(hinweis).toContainText("1 ABR 22/21");
  await expect(hinweis).toContainText("§ 3 Abs. 2 Nr. 1 ArbSchG");
  // working time is on: Heute offers the stamp button and no week, its addresses open
  await expect(kommen).toBeVisible();
  await expect(page.getByRole("region", { name: t("stoppuhr_titel") })).toBeVisible();
  await expect(woche).toHaveCount(0);
  await page.goto("/zeiten");
  await expect(page).toHaveURL(/\/zeiten$/);
  await expect(hinweis).toBeVisible();

  await hinweis.getByRole("button", { name: t("pflicht_hinweis_ok") }).click();
  await expect(hinweis).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("nav_zeiten"));
  await expect(hinweis).toHaveCount(0);

  // and it cannot be switched off while Ole works here
  await page.goto("/einstellungen");
  const arbeitszeit = page.getByRole("checkbox", { name: t("modul_arbeitszeit") });
  await expect(arbeitszeit).toBeChecked();
  // the server refuses and the box springs back as soon as its answer is in, which can be before
  // uncheck() looks at the box again; so click, then wait for the refusal and the box
  await arbeitszeit.click();
  await expect(page.getByRole("alert")).toHaveText(t("fehler_arbeitszeit_pflicht"));
  await expect(arbeitszeit).toBeChecked();
});

test("the settings of a business without employees name no working time law @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/einstellungen");
  const dienstplan = page.getByRole("checkbox", { name: t("modul_dienstplan") });
  await expect(dienstplan).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("§");
  await expect(page.getByRole("heading", { name: t("pruefung_titel") })).toHaveCount(0);
  await expect(page.getByText(t("modul_nur_mit_beschaeftigten"))).toHaveCount(2);
});

test("with working time the settings keep the checks and name no hint", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  await expect(page.getByRole("heading", { name: t("pruefung_titel") })).toBeVisible();
  await expect(page.getByText(t("modul_nur_mit_beschaeftigten"))).toHaveCount(0);
});

test("Heute leads a new business to its first customer and its first order @phone", async ({
  page,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  await page.getByRole("link", { name: t("kunde_erster") }).click();
  await page.getByRole("button", { name: t("kunde_anlegen") }).click();
  const kunde = page.getByRole("dialog", { name: t("kunde_anlegen") });
  await kunde.getByLabel(t("kunde_name")).fill("Bäckerei Harms");
  await kunde.getByRole("button", { name: t("kunde_anlegen") }).click();
  await expect(kunde).toHaveCount(0);

  await page.goto("/");
  await page.getByRole("link", { name: t("auftrag_erster") }).click();
  await page.getByRole("button", { name: t("auftrag_anlegen") }).click();
  const auftrag = page.getByRole("dialog", { name: t("auftrag_anlegen") });
  await auftrag.getByLabel(t("auftrag_name"), { exact: true }).fill("Webseite");
  await auftrag.getByRole("button", { name: t("auftrag_anlegen") }).click();
  await expect(auftrag).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: t("stoppuhr_titel") })).toBeVisible();
  await expect(page.getByRole("link", { name: t("auftrag_erster") })).toHaveCount(0);
  await expect(page.getByRole("link", { name: t("kunde_erster") })).toHaveCount(0);
});

test("the orders without a customer lead to the tab of the customers @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/projekte");
  await page.getByRole("link", { name: t("kunde_anlegen") }).click();
  await expect(page.getByRole("tab", { name: t("projekte_tab_kunden") })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("Heute counts an archived customer as none @phone", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/projekte?reiter=kunden");
  await page.getByRole("button", { name: t("kunde_anlegen") }).click();
  const kunde = page.getByRole("dialog", { name: t("kunde_anlegen") });
  await kunde.getByLabel(t("kunde_name")).fill("Bäckerei Harms");
  await kunde.getByRole("button", { name: t("kunde_anlegen") }).click();
  await expect(kunde).toHaveCount(0);
  const archivieren = t("archivieren").replace("{name}", "Bäckerei Harms");
  await page.getByRole("button", { name: archivieren }).click();
  await expect(page.getByRole("row", { name: /Bäckerei Harms/ })).toContainText(t("archiviert"));

  await page.goto("/");
  await expect(page.getByRole("link", { name: t("kunde_erster") })).toBeVisible();
  await expect(page.getByRole("link", { name: t("auftrag_erster") })).toHaveCount(0);
});

test("the buttons of the empty screens are large enough to tap @phone", async ({
  page,
  isMobile,
}) => {
  // DESIGN.md asks for 44 px on the phone; at the desktop they keep the height of every button
  const height = isMobile ? 44 : 36;
  await betriebAnlegen(page, FREELANCER);
  for (const [path, name] of [
    ["/", t("kunde_erster")],
    ["/projekte", t("kunde_anlegen")],
  ] as const) {
    await page.goto(path);
    const link = page.getByRole("link", { name });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())?.height, path).toBeGreaterThanOrEqual(height);
  }
});

test("an external in a business without employees gets no next step @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page, FREELANCER);
  const erika = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, erika, "Erika Extern", "extern");
  await erika.goto("/");
  await expect(erika.getByRole("heading", { name: t("stoppuhr_titel") })).toBeVisible();
  await erika.waitForLoadState("networkidle");
  await expect(erika.getByRole("link", { name: t("kunde_erster") })).toHaveCount(0);
  await erika.close();
});

test("no next step while the customers could not be loaded", async ({ page }) => {
  await betriebAnlegen(page, FREELANCER);
  await page.route("**/api/v1/projektzeit/kunden", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: t("stoppuhr_titel") })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("link", { name: t("kunde_erster") })).toHaveCount(0);
  await expect(page.getByRole("link", { name: t("auftrag_erster") })).toHaveCount(0);
});
