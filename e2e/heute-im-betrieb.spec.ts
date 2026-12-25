import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { betriebAnlegen, einladungAnnehmen, senden, zweiterBrowser } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

test("the owner sees who is there and what there is to do @phone", async ({
  page: jonas,
  browser,
}) => {
  await betriebAnlegen(jonas);
  const sandra = await zweiterBrowser(browser, test.info());
  const nutzerId = await einladungAnnehmen(jonas, sandra, "Sandra Kühn");
  // yesterday she came and never left
  await senden(jonas, "POST", "/api/v1/arbeitszeit/stempelungen/nachtrag", {
    nutzerId,
    art: "kommen",
    zeitpunkt: Math.floor(Date.now() / 60_000) * 60_000 - 26 * 60 * 60_000,
    grund: "Zettel",
  });

  await jonas.goto("/");
  const stand = jonas.getByRole("region", { name: t("betrieb_heute_titel") });
  await expect(stand.getByRole("listitem").filter({ hasText: "Sandra Kühn" })).toContainText(
    t("betrieb_stand_nicht_da"),
  );
  const zuTun = jonas.getByRole("region", { name: t("betrieb_todo_titel") });
  await expect(zuTun).toContainText(t("betrieb_todo_offen", { anzahl: "1" }));
  for (const farbe of ["light", "dark"] as const) {
    await thema(jonas, farbe);
    expect((await new AxeBuilder({ page: jonas }).analyze()).violations).toEqual([]);
  }
  await zuTun.getByRole("link", { name: /Sandra Kühn/ }).click();
  await expect(jonas).toHaveURL(new RegExp(`/zeiten.*${nutzerId}`));

  // whoever does not keep the others' times sees only their own day
  await sandra.goto("/");
  await expect(sandra.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(sandra.getByRole("region", { name: t("betrieb_heute_titel") })).toHaveCount(0);
});
