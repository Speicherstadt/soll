import { expect, type Page, test } from "@playwright/test";
import { t, weberMitTerminal } from "./kiosk.ts";
import { ersatzFuerNfc, karteAuflegen, UID_KARTE } from "./nfc.ts";

/*
 * "Karte an diesem Gerät lesen" under Einstellungen listens only while its dialog is open (#237):
 * a card held to the device afterwards must not wait in the field for the next person.
 */

test.use({ locale: "de" });

const dialogOeffnen = async (jonas: Page) => {
  await jonas.getByRole("button", { name: t("terminal_karte_eintragen") }).click();
  const dialog = jonas.getByRole("dialog");
  await expect(dialog.getByLabel(t("terminal_karte_uid"))).toBeVisible();
  return dialog;
};
const leser = (jonas: Page) => jonas.evaluate(() => window.__nfcLeser.length);

test.beforeEach(async ({ page: jonas, browser }) => {
  await jonas.addInitScript(ersatzFuerNfc, true);
  await weberMitTerminal(jonas, browser, test.info());
});

test("closing the dialog ends the reading, by Abbrechen, Escape and saving @terminal", async ({
  page: jonas,
}) => {
  const wege = [
    (dialog: ReturnType<Page["getByRole"]>) =>
      dialog.getByRole("button", { name: t("abbrechen") }).click(),
    () => jonas.keyboard.press("Escape"),
    async (dialog: ReturnType<Page["getByRole"]>) => {
      await dialog.getByLabel(t("terminal_karte_person")).selectOption({ label: "Sandra Kühn" });
      await dialog.getByLabel(t("terminal_karte_uid")).fill("04:11:22:33:44:55:66");
      await dialog.getByRole("button", { name: t("terminal_speichern") }).click();
    },
  ];
  for (const schliessen of wege) {
    const dialog = await dialogOeffnen(jonas);
    await dialog.getByRole("button", { name: t("terminal_karte_lesen") }).click();
    await expect.poll(() => leser(jonas)).toBe(1);
    await schliessen(dialog);
    await expect(dialog).toBeHidden();
    await expect.poll(() => leser(jonas)).toBe(0);
    await karteAuflegen(jonas, UID_KARTE);
    const wieder = await dialogOeffnen(jonas);
    await expect(wieder.getByLabel(t("terminal_karte_uid"))).toHaveValue("");
    await expect(wieder.getByRole("status")).toBeEmpty();
    // opening alone does not start the reading again
    expect(await leser(jonas)).toBe(0);
    await jonas.keyboard.press("Escape");
    await expect(wieder).toBeHidden();
  }
});

test("a second tap reads once, and after a card the button reads the next one @terminal", async ({
  page: jonas,
}) => {
  const dialog = await dialogOeffnen(jonas);
  const lesen = dialog.getByRole("button", { name: t("terminal_karte_lesen") });
  await lesen.click();
  await expect.poll(() => leser(jonas)).toBe(1);
  await lesen.click();
  await lesen.click();
  await expect.poll(() => leser(jonas)).toBe(1);
  await karteAuflegen(jonas, UID_KARTE);
  await expect(dialog.getByLabel(t("terminal_karte_uid"))).toHaveValue(UID_KARTE);
  await expect.poll(() => leser(jonas)).toBe(0);
  await lesen.click();
  await expect.poll(() => leser(jonas)).toBe(1);
  await karteAuflegen(jonas, "04:99:88:77:66:55:44");
  await expect(dialog.getByLabel(t("terminal_karte_uid"))).toHaveValue("04:99:88:77:66:55:44");
});
