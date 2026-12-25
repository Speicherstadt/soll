import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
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

/** The names of the links of the navigation: the sidebar at the desktop, the tab bar on a phone */
const navigation = (page: Page) =>
  page.getByRole("navigation", { name: t("nav_bereiche") }).getByRole("link");

test("a business without employees shows project time only, also at its addresses @phone", async ({
  page,
  isMobile,
}) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  await expect(page.getByRole("main")).toContainText(t("heute_ohne_arbeitszeit"));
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

test("the first employee switches working time on and the owner reads why @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page, FREELANCER);
  await page.goto("/");
  const hinweis = page.getByRole("region", { name: t("pflicht_hinweis_titel") });
  await expect(page.getByRole("main")).toContainText(t("heute_ohne_arbeitszeit"));
  await expect(hinweis).toHaveCount(0);

  const ole = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, ole, "Ole Jensen");
  await ole.close();

  await page.reload();
  await expect(hinweis).toBeVisible();
  await expect(hinweis).toContainText("1 ABR 22/21");
  await expect(hinweis).toContainText("§ 3 Abs. 2 Nr. 1 ArbSchG");
  // working time is on: Heute offers the stamp button, its addresses open
  await expect(page.getByRole("main")).not.toContainText(t("heute_ohne_arbeitszeit"));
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
