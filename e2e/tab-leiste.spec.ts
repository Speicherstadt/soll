/* The tab bar and the pages above it keep to a narrow phone (#214) */

import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const PZ = "/api/v1/projektzeit";
const leiste = (page: Page) => page.getByRole("navigation", { name: de.nav_bereiche ?? "" });

for (const { schrift, breite } of [
  { schrift: 24, breite: 320 },
  { schrift: 32, breite: 412 },
])
  test(`five tabs stay inside the bar with a ${schrift} px browser font at ${breite} px @phone`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the tab bar is for phones");
    await page.setViewportSize({ width: breite, height: 800 });
    await betriebAnlegen(page);
    await page.goto("/mehr");
    await expect(leiste(page).getByRole("link")).toHaveCount(5);
    await page.addStyleTag({ content: `html { font-size: ${schrift}px !important; }` });
    const ueber = await leiste(page).evaluate((nav) => nav.scrollWidth - nav.clientWidth);
    expect(ueber).toBeLessThanOrEqual(0);
  });

// the table's visually hidden header stays inside its scrolling box
for (const pfad of ["/", "/projekte"])
  test(`${pfad} with a long word in the order name is no wider than the phone @phone`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "for phones");
    await betriebAnlegen(page);
    const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
    const { projektId } = await senden(page, "POST", `${PZ}/projekte`, {
      kundeId: kunde.kundeId,
      name: "Mehrfamilienhausfassadensanierung Elbhof",
      farbe: "blau",
    });
    await senden(page, "POST", `${PZ}/stoppuhr/start`, { projektId, taetigkeitId: "werkstatt" });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(pfad);
    await expect(page.getByRole("table").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  });
