import { expect, test } from "@playwright/test";
import { messagesOf } from "./locales.ts";

test.use({ locale: "de" });

test("the check page says to wait when an address asks too often", async ({ page }) => {
  await page.route("**/api/v1/pruefen", (route) =>
    route.fulfill({ status: 429, json: { fehler: "zu_viele" } }),
  );
  await page.goto("/pruefen?betrieb=weber");
  await page.locator("textarea[name=pruefwert]").fill("soll-pruefwert-abc");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByRole("alert")).toHaveText(messagesOf("de").fehler_zu_viele ?? "");
});
