import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { messagesOf } from "./locales.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;

test("offers a new account only where the instance takes one @phone", async ({ page }) => {
  await page.goto("/anmelden");
  const neu = page.getByRole("link", { name: t("registrieren_titel") });
  await expect(neu).toBeVisible();

  // an instance with SOLL_REGISTRIERUNG=zu, as its server answers (routes/registrieren.test.ts)
  await page.route("**/api/v1/anmeldung", (route) =>
    route.fulfill({ json: { registrierung: false, mail: false } }),
  );
  await page.route("**/api/auth/sign-up/email", (route) =>
    route.fulfill({ status: 403, json: { code: "REGISTRIERUNG_ZU", message: "" } }),
  );
  const gefragt = page.waitForResponse("**/api/v1/anmeldung");
  await page.reload();
  await gefragt;
  await expect(page.getByRole("button", { name: t("anmelden_knopf"), exact: true })).toBeVisible();
  await expect(neu).toBeHidden();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // whoever still opens the form learns the way
  await page.goto("/registrieren");
  await page.getByLabel(t("registrieren_name")).fill("Fremd");
  await page.getByLabel(t("registrieren_email")).fill("fremd@betrieb.test");
  await page.getByLabel(t("passwort_label")).fill("geheim-geheim-123");
  await page.getByRole("button", { name: t("registrieren_knopf") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("registrieren_zu"));
});
