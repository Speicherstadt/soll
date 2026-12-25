import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { betriebAnlegen } from "./betrieb.ts";
import { locales, messagesOf } from "./locales.ts";
import { SEITEN } from "./seiten.ts";

const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const de = messagesOf("de");

// The app follows the browser's language; Playwright's default is en-US
test.use({ locale: "de" });
const text = (key: string) => de[key] ?? key;

// A signed-in owner of a business with every module, so every area is there
test.beforeEach(async ({ page }) => {
  await betriebAnlegen(page);
});

test("the sidebar reaches every page and marks the current one", async ({ page }) => {
  await page.goto("/");
  const leiste = page.getByRole("navigation", { name: text("nav_bereiche") });
  await expect(leiste.getByText(`v${version}`)).toBeVisible();
  for (const seite of SEITEN.filter((s) => s.pfad !== "/mehr")) {
    await leiste.getByRole("link", { name: text(seite.titel) }).click();
    await expect(page).toHaveURL(seite.pfad);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(text(seite.titel));
    await expect(leiste.getByRole("link", { name: text(seite.titel) })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("the tab bar reaches Heute, Zeiten, Plan, Abwesenheit and Mehr, and Mehr the rest @phone", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "the tab bar is for phones");
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: text("nav_bereiche") });
  const ziele = [
    { name: "nav_zeiten", titel: "nav_zeiten" },
    { name: "nav_plan", titel: "nav_dienstplan" },
    { name: "nav_abwesenheit", titel: "nav_abwesenheiten" },
    { name: "nav_mehr", titel: "nav_mehr" },
    { name: "nav_heute", titel: "nav_heute" },
  ];
  for (const ziel of ziele) {
    await tabs.getByRole("link", { name: text(ziel.name) }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(text(ziel.titel));
    await expect(tabs.getByRole("link", { name: text(ziel.name) })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
  await page.goto("/mehr");
  for (const key of ["nav_projekte", "nav_auswertungen", "nav_einstellungen"]) {
    await page
      .getByRole("main")
      .getByRole("link", { name: text(key) })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(text(key));
    await page.goBack();
  }
});

for (const locale of locales)
  test(`five tabs fit a narrow phone in ${locale} @phone`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "the tab bar is for phones");
    await page.setViewportSize({ width: 320, height: 640 });
    await page.addInitScript((wert) => localStorage.setItem("PARAGLIDE_LOCALE", wert), locale);
    const texte = messagesOf(locale);
    const tabs = page.getByRole("navigation", { name: texte.nav_bereiche ?? "" });
    for (const pfad of ["/", "/zeiten", "/dienstplan", "/abwesenheiten", "/mehr"]) {
      await page.goto(pfad);
      const links = tabs.getByRole("link");
      await expect(links).toHaveCount(5);
      await page.waitForLoadState("networkidle");
      // the current tab is bold and so the widest; its text stays inside its own tab, on one line
      const passt = await tabs.locator("[aria-current=page]").evaluate((link) => {
        const bereich = document.createRange();
        bereich.selectNodeContents(link);
        const wort = [...bereich.getClientRects()].at(-1);
        const feld = link.getBoundingClientRect();
        return {
          breite: Math.round((wort?.width ?? 999) - feld.width),
          hoehe: feld.height,
          rand: Math.max(feld.right - 320, -feld.left, 44 - feld.width),
          zeile: wort?.height ?? 99,
        };
      });
      // a page wider than the phone pushes the fixed bar out of sight
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth), pfad)
        .toBeLessThanOrEqual(320);
      expect(passt.breite, pfad).toBeLessThanOrEqual(-2);
      expect(passt.rand, pfad).toBeLessThanOrEqual(0);
      expect(passt.zeile, pfad).toBeLessThan(24);
      expect(passt.hoehe, pfad).toBeGreaterThanOrEqual(44);
    }
  });

test("the tab targets are at least 44 px high @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the tab bar is for phones");
  await page.goto("/");
  for (const link of await page.getByRole("navigation").getByRole("link").all()) {
    expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("dark stays dark after a reload", async ({ page }) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: text("einstellungen_tab_konto") }).click();
  const gruppe = page.getByRole("main").getByRole("group", { name: text("theme_label") });
  await gruppe.getByRole("button", { name: text("theme_dunkel") }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("tab", { name: text("einstellungen_tab_konto") }).click();
  await gruppe.getByRole("button", { name: text("theme_system") }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
});

test("both colour pickers show the theme chosen in either", async ({ page }) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: text("einstellungen_tab_konto") }).click();
  await page
    .getByRole("main")
    .getByRole("group", { name: text("theme_label") })
    .getByRole("button", { name: text("theme_dunkel") })
    .click();
  await expect(
    page
      .getByRole("navigation")
      .getByRole("group", { name: text("theme_label") })
      .getByRole("button", { name: text("theme_dunkel") }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("a picker reached by keyboard shows its focus @phone", async ({ page }) => {
  await page.goto("/mehr");
  const knopf = page
    .getByRole("main")
    .getByRole("group", { name: text("theme_label") })
    .getByRole("button", { name: text("theme_system") });
  await knopf.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(knopf).toBeFocused();
  await expect(knopf).not.toHaveCSS("outline-style", "none");
});

test("the chosen language stays after a reload", async ({ page }) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: text("einstellungen_tab_konto") }).click();
  await page.getByRole("main").getByLabel(text("sprache_label")).selectOption("en");
  // choosing a language reloads the page (Paraglide's setLocale), and the settings load their
  // data again: on a busy CI runner the heading takes longer than the default 5 s to return
  const nachNeuladen = { timeout: 15_000 };
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messagesOf("en").nav_einstellungen ?? "",
    nachNeuladen,
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messagesOf("en").nav_einstellungen ?? "",
    nachNeuladen,
  );
});

// scrolling the row must not move the page: the settings rebuild their tabs on a module switch
test("switching a module keeps the scroll position @phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/einstellungen");
  const schalter = page.getByRole("checkbox", { name: text("modul_terminal") });
  await expect(schalter).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await schalter.evaluate((el) => el.scrollIntoView({ block: "start" }));
  const vorher = await page.evaluate(() => window.scrollY);
  const an = await schalter.isChecked();
  const reiter = page.getByRole("tab", { name: text("einstellungen_tab_terminal") });
  await expect(reiter).toHaveCount(an ? 1 : 0);
  await schalter.click();
  // the tabs are rebuilt once the session is loaded again: the Terminal tab comes or goes
  await expect(reiter).toHaveCount(an ? 0 : 1);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(vorher);
});

// a row that ends exactly between two tabs looks complete: an arrow says there is more (#244)
test("an arrow shows that tabs are hidden and brings them into view @phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/projekte");
  const tabs = page.getByRole("tablist").getByRole("tab");
  const links = page.getByTestId("reiter-links");
  const rechts = page.getByTestId("reiter-rechts");
  await expect(rechts).toBeVisible();
  await expect(links).toBeHidden();
  const box = await rechts.boundingBox();
  expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  await rechts.click();
  await expect(links).toBeVisible();
  await rechts.click();
  await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
  await expect(rechts).toBeHidden();
});

test("the chosen tab is not under an arrow @phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/projekte?reiter=auswertung");
  await expect(page.getByTestId("reiter-rechts")).toBeVisible();
  const gewaehlt = page.getByRole("tab", { selected: true });
  await expect
    .poll(async () => {
      const tab = await gewaehlt.boundingBox();
      const vor = await page.getByTestId("reiter-links").boundingBox();
      const nach = await page.getByTestId("reiter-rechts").boundingBox();
      if (!tab || !vor || !nach) return false;
      return tab.x >= vor.x + vor.width && tab.x + tab.width <= nach.x;
    })
    .toBe(true);
});

// turning or narrowing the screen: the arrows appear and the chosen tab stays clear of them
test("the chosen tab stays in view when the screen narrows @phone", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 700 });
  await page.goto("/projekte?reiter=auswertung");
  const gewaehlt = page.getByRole("tab", { selected: true });
  await expect(gewaehlt).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.setViewportSize({ width: 390, height: 700 });
  const rechts = page.getByTestId("reiter-rechts");
  await expect(rechts).toBeVisible();
  await expect
    .poll(async () => {
      const tab = await gewaehlt.boundingBox();
      const pfeil = await rechts.boundingBox();
      return tab && pfeil ? tab.x + tab.width <= pfeil.x : false;
    })
    .toBe(true);
});

test.describe("in Arabic", () => {
  test.use({ locale: "ar" });

  test("the chosen tab is in view from right to left @phone", async ({ page }) => {
    await page.goto("/projekte?reiter=haben");
    const tabs = page.getByRole("tablist").getByRole("tab");
    await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
  });

  test("the arrow points to the side the tabs are hidden on @phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/projekte");
    await expect(page.getByTestId("reiter-links")).toBeVisible();
    await expect(page.getByTestId("reiter-rechts")).toBeHidden();
  });

  test("the layout mirrors: the sidebar sits on the right", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const leiste = await page.getByRole("navigation").boundingBox();
    const breite = page.viewportSize()?.width ?? 0;
    expect((leiste?.x ?? 0) + (leiste?.width ?? 0)).toBeGreaterThan(breite - 2);
  });

  // [tdd-review] PR #101: darstellung.tsx uses physical `right-2` instead of logical `end-2`,
  // placing the chevron on top of the globe icon in RTL (Arabic).
  test("the language picker icons sit on opposite sides in RTL", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const select = page
      .getByRole("navigation")
      .getByLabel(messagesOf("ar").sprache_label ?? "sprache_label");
    const icons = select.locator("..").locator("svg");
    await expect(icons).toHaveCount(2);
    const globe = await icons.nth(0).boundingBox();
    const chevron = await icons.nth(1).boundingBox();
    expect(globe).not.toBeNull();
    expect(chevron).not.toBeNull();
    if (!globe || !chevron) return;
    // In RTL, globe (inline-start) is on the right and chevron (inline-end) must be to its left without overlapping
    expect(chevron.x + chevron.width).toBeLessThan(globe.x);
  });
});

test("the chosen language stays when the browser blocks local storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: text("einstellungen_tab_konto") }).click();
  await page.getByRole("main").getByLabel(text("sprache_label")).selectOption("en");
  // the same reload after setLocale as above: on a busy runner it takes longer than 5 s
  const nachNeuladen = { timeout: 15_000 };
  await expect(page.locator("html")).toHaveAttribute("lang", "en", nachNeuladen);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messagesOf("en").nav_einstellungen ?? "",
    nachNeuladen,
  );
});

test("projekte and verfahrensdoku do not overflow horizontally on phone @phone", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "the overflow check is for phones");
  for (const route of ["/", "/projekte", "/verfahrensdoku", "/einstellungen"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow, `${route} overflowed`).toBe(false);
  }
  // one row that scrolls sideways; the chosen tab is in view after a change and after loading (#187)
  await page.goto("/projekte");
  const tabs = page.getByRole("tablist").getByRole("tab");
  await expect(tabs.first()).toBeVisible();
  const oben = await Promise.all(
    (await tabs.all()).map(async (tab) => (await tab.boundingBox())?.y),
  );
  expect(new Set(oben).size).toBe(1);
  await expect(tabs.last()).not.toBeInViewport({ ratio: 0.99 });
  await tabs.last().click();
  await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
  await page.reload();
  await expect(tabs.last()).toBeInViewport({ ratio: 0.99 });
});
