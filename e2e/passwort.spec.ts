import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  betriebAnlegen,
  einladungAnnehmen,
  kontoAnlegen,
  PASSWORT,
  senden,
  zweiterBrowser,
} from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

// Changing a password, and resetting it with a link of the owner (#208)
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, name = "") => (de[key] ?? key).replace("{name}", name);
const NEU = "ganz-neues-passwort-1";

const axe = async (page: Page) => {
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations, farben).toEqual([]);
  }
};

const anmelden = async (page: Page, kennung: string, passwort: string) => {
  await page.goto("/anmelden");
  await page.getByLabel(t("anmelden_kennung")).fill(kennung);
  await page.getByLabel(t("passwort_label")).fill(passwort);
  await page.getByRole("button", { name: t("anmelden_knopf"), exact: true }).click();
};

const reiter = async (page: Page, name: string) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t(name) }).click();
};

test("the owner makes a link, and a person without e-mail signs in with a new password @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");

  await reiter(page, "einstellungen_tab_personen");
  // for one's own account there is "change password"
  await expect(
    page.getByRole("button", { name: t("passwort_zuruecksetzen_fuer", "Jonas Weber") }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: t("passwort_zuruecksetzen_fuer", "Sandra") }).click();
  const feld = page.getByLabel(t("einladung_link", "Sandra"), { exact: true });
  await expect(feld).toHaveValue(/\/passwort\//);
  await expect(page.getByText(t("passwort_link_text", "Sandra"))).toBeVisible();
  await axe(page);

  const pfad = new URL(await feld.inputValue()).pathname;
  await sandra.goto(pfad);
  await expect(sandra.getByLabel(t("passwort_neu"))).toBeVisible();
  // axe checks this page in accessibility.spec.ts
  await sandra.getByLabel(t("passwort_neu")).fill(NEU);
  await sandra.getByRole("button", { name: t("passwort_setzen") }).click();
  const erfolg = sandra.getByRole("status");
  await expect(erfolg).toContainText("sandra");
  const kennung = /als (\S+)\.$/.exec((await erfolg.textContent()) ?? "")?.[1] ?? "";
  // her session on this device has ended as well, so the link leads to the sign-in
  await sandra.getByRole("link", { name: t("anmelden_titel") }).click();
  await expect(sandra).toHaveURL("/anmelden");
  await anmelden(sandra, kennung, NEU);
  await expect(sandra).toHaveURL("/");

  await sandra.goto(pfad);
  await expect(sandra.getByRole("alert")).toHaveText(t("einladung_ungueltig"));
});

test("an account of a second business gets no link, and the owner reads what is left", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");
  await senden(sandra, "POST", "/api/auth/organization/create", {
    name: "Sandras Laden",
    slug: `sandra-${crypto.randomUUID().slice(0, 8)}`,
  });
  await reiter(page, "einstellungen_tab_personen");
  await page.getByRole("button", { name: t("passwort_zuruecksetzen_fuer", "Sandra") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("passwort_nicht_ueber_betrieb", "Sandra"));
  await expect(page.getByLabel(t("einladung_link", "Sandra"), { exact: true })).toHaveCount(0);
});

test("a planner sees the people without the button", async ({ page, browser }, info) => {
  await betriebAnlegen(page);
  const tom = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, tom, "Tom", "planer");
  await reiter(tom, "einstellungen_tab_personen");
  await expect(tom.getByRole("table", { name: t("personen_titel") })).toContainText("Jonas Weber");
  await expect(tom.getByRole("button", { name: t("passwort_zuruecksetzen") })).toHaveCount(0);
});

test("a signed-in person changes the password; the other device is signed out @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const { email } = (await (await page.request.get("/api/auth/get-session")).json()).user as {
    email: string;
  };
  const handy = await zweiterBrowser(browser, info);
  await anmelden(handy, email, PASSWORT);
  await expect(handy).toHaveURL("/");

  await reiter(page, "einstellungen_tab_konto");
  const form = page.getByRole("form", { name: t("passwort_aendern") });
  await form.getByLabel(t("passwort_bisher")).fill("falsch-falsch-1");
  await form.getByLabel(t("passwort_neu")).fill(NEU);
  await form.getByRole("button").click();
  await expect(form.getByRole("alert")).toHaveText(t("passwort_falsch"));
  await form.getByLabel(t("passwort_bisher")).fill(PASSWORT);
  await form.getByRole("button").click();
  await expect(form.getByRole("status")).toHaveText(t("passwort_geaendert"));
  await axe(page);

  await handy.goto("/");
  await expect(handy).toHaveURL("/anmelden");
  await anmelden(handy, email, NEU);
  await expect(handy).toHaveURL("/");
});

test("who forgot the password reads who can help where the server sends no mail @phone", async ({
  page,
}) => {
  await page.goto("/anmelden");
  await page.getByRole("link", { name: t("anmelden_vergessen") }).click();
  await expect(page.getByRole("heading", { level: 1, name: t("vergessen_titel") })).toBeVisible();
  await expect(page.getByText(t("vergessen_inhaber"))).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

// The e2e server has no SMTP, so the server's side of this form is stood in for here; that it mails
// and tells nobody whether an account exists is tested in passwort-vergessen.test.ts
test("with mail, asking for a link says the same whatever the address @phone", async ({ page }) => {
  await page.route("**/api/v1/anmeldung", (route) =>
    route.fulfill({ json: { registrierung: true, mail: true } }),
  );
  await page.route("**/api/v1/passwort-vergessen", (route) =>
    route.fulfill({ status: 202, json: { ok: true } }),
  );
  await page.goto("/passwort-vergessen");
  await expect(page.getByLabel(t("registrieren_email"))).toBeVisible();
  await axe(page);
  await page.getByLabel(t("registrieren_email")).fill("jonas@weber.test");
  const anfrage = page.waitForRequest((r) => r.method() === "POST");
  await page.getByRole("button", { name: t("vergessen_knopf") }).click();
  expect((await anfrage).postDataJSON()).toEqual({ email: "jonas@weber.test" });
  await expect(page.getByRole("status")).toHaveText(t("vergessen_gesendet"));
});

test("an account without a business can open a link as well", async ({ page }) => {
  await kontoAnlegen(page);
  await page.goto("/passwort/unbekannt");
  await expect(page.getByRole("alert")).toHaveText(t("einladung_ungueltig"));
});
