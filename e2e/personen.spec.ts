import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  betriebAnlegen,
  einladungAnnehmen,
  einladungsLink,
  senden,
  zweiterBrowser,
} from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

// Inviting after the setup (#152): Einstellungen › Personen for owner and planner
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

const zumTab = async (page: Page) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_personen") }).click();
};

const einladen = async (page: Page, name: string, rolle: string) => {
  await page.getByLabel(t("person_name")).fill(name);
  await page.getByLabel(t("person_rolle")).selectOption({ label: rolle });
  await page.getByRole("button", { name: t("personen_einladen") }).click();
};

test("the owner invites someone after the setup, who then is on the list @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  await zumTab(page);
  const liste = page.getByRole("table", { name: t("personen_titel") });
  await expect(liste).toContainText("Jonas Weber");
  await expect(liste).toContainText(t("rolle_inhaber"));

  await einladen(page, "Lea Hansen", t("rolle_mitarbeiter"));
  const link = page.getByRole("textbox", { name: /Lea Hansen/ });
  await expect(link).toHaveValue(/\/einladung\//);
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }

  const lea = await zweiterBrowser(browser, info);
  const token = (await link.inputValue()).split("/einladung/")[1] ?? "";
  await senden(lea, "POST", `/api/v1/einladung/${token}/annehmen`, {
    benutzername: `lea${crypto.randomUUID().slice(0, 6)}`,
    passwort: "lange-genug-123",
  });
  await page.reload();
  await page.getByRole("tab", { name: t("einstellungen_tab_personen") }).click();
  await expect(liste).toContainText("Lea Hansen");
  await expect(liste).toContainText(t("rolle_mitarbeiter"));
});

test("a planner invites employees and external staff only; an employee sees no tab", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const tom = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, tom, "Tom", "planer");
  await zumTab(tom);
  const rollen = await tom.getByLabel(t("person_rolle")).locator("option").allTextContents();
  expect(rollen).toEqual([t("rolle_mitarbeiter"), t("rolle_extern")]);
  await einladen(tom, "Max Brandt", t("rolle_extern"));
  await expect(tom.getByRole("textbox", { name: /Max Brandt/ })).toHaveValue(/\/einladung\//);

  const lea = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, lea, "Lea", "mitarbeiter");
  await lea.goto("/einstellungen");
  await expect(lea.getByRole("tab", { name: t("einstellungen_tab_konto") })).toBeVisible();
  await expect(lea.getByRole("tab", { name: t("einstellungen_tab_personen") })).toHaveCount(0);
});

test("after one invitation the role falls back to employee, never to owner", async ({ page }) => {
  await betriebAnlegen(page);
  await zumTab(page);
  const rolle = page.getByLabel(t("person_rolle"));
  // nothing chosen yet: an employee, as the field shows
  await expect(rolle).toHaveValue("mitarbeiter");
  await einladen(page, "Lea Hansen", t("rolle_mitarbeiter"));
  await expect(page.getByRole("textbox", { name: /Lea Hansen/ })).toHaveValue(/\/einladung\//);
  // the form is reset for the next person: the owner's first option would make them an owner
  await expect(rolle).toHaveValue("mitarbeiter");
  const anfrage = page.waitForRequest((r) => r.url().endsWith("/api/v1/einladungen"));
  await page.getByLabel(t("person_name")).fill("Max Brandt");
  await page.getByRole("button", { name: t("personen_einladen") }).click();
  expect((await anfrage).postDataJSON()).toEqual({ name: "Max Brandt", rolle: "mitarbeiter" });
});

test("a double click accepts an invitation once", async ({ page, browser }, info) => {
  await betriebAnlegen(page);
  const pfad = await einladungsLink(page, "Lea Hansen");
  const lea = await zweiterBrowser(browser, info);
  await lea.goto(pfad);
  await lea.getByLabel(t("einladung_benutzername")).fill(`lea${crypto.randomUUID().slice(0, 6)}`);
  await lea.getByLabel(t("passwort_label")).fill("lange-genug-123");
  const gesendet: string[] = [];
  lea.on("request", (anfrage) => {
    if (anfrage.url().endsWith("/annehmen")) gesendet.push(anfrage.url());
  });
  await lea.getByRole("button", { name: t("einladung_knopf") }).dblclick();
  await expect(lea).toHaveURL(/\/$/);
  expect(gesendet).toHaveLength(1);
});

test("after a refused username the invitation can be accepted with the next try", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const pfad = await einladungsLink(page, "Lea Hansen");
  const lea = await zweiterBrowser(browser, info);
  await lea.goto(pfad);
  await lea.route(
    "**/annehmen",
    (route) => route.fulfill({ status: 409, json: { fehler: "benutzername_vergeben" } }),
    { times: 1 },
  );
  await lea.getByLabel(t("einladung_benutzername")).fill(`lea${crypto.randomUUID().slice(0, 6)}`);
  await lea.getByLabel(t("passwort_label")).fill("lange-genug-123");
  await lea.getByRole("button", { name: t("einladung_knopf") }).click();
  await expect(lea.getByRole("alert")).toHaveText(t("einladung_vergeben"));
  await lea.getByRole("button", { name: t("einladung_knopf") }).click();
  await expect(lea).toHaveURL(/\/$/);
});

test("people and open invitations that did not load are named, not shown as none", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.route(/\/api\/v1\/(mitglieder|einladungen)$/, (route) =>
    route.fulfill({ status: 500, json: { fehler: "intern" } }),
  );
  await zumTab(page);
  await expect(page.getByRole("alert").filter({ hasText: t("laden_fehler") })).toHaveCount(2);
  await expect(page.getByRole("heading", { name: t("einladungen_offene_titel") })).toBeVisible();
});
