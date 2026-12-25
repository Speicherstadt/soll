import { expect, test } from "@playwright/test";
import { koppeln, pinSetzen, pinTippen, t, tabletOeffnen, weberMitTerminal } from "./kiosk.ts";
import { anschlaege, LESER_MS, lesen, MENSCH_MS, NUMMER, tasten } from "./leser.ts";
import { ersatzFuerNfc, karteAuflegen, NTAG, UID_KARTE } from "./nfc.ts";

test.use({ locale: "de" });

test("the pairing code goes in from a keyboard @terminal", async ({ page: jonas, browser }) => {
  await weberMitTerminal(jonas, browser, test.info());
  await jonas.getByLabel(t("terminal_geraet_name")).fill("Eingang");
  await jonas.getByRole("button", { name: t("terminal_koppeln") }).click();
  const code = (await jonas.getByTestId("code").textContent()) ?? "";
  const tablet = await tabletOeffnen(browser, test.info());
  await tablet.goto("/terminal");
  await tablet.getByLabel(t("kiosk_code")).focus();
  await tasten(tablet, anschlaege(code.replace("-", ""), MENSCH_MS));
  await expect(tablet.getByTestId("uhr")).toBeVisible();
});

test("a reader leaves the keys of an NTAG 424 DNA and the closed dialog alone @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const eintragen = jonas.getByRole("button", { name: t("terminal_karte_eintragen") });
  const dialog = jonas.getByRole("dialog");
  const nummer = dialog.getByLabel(t("terminal_karte_uid"));
  await eintragen.click();
  await dialog.getByLabel(t("terminal_karte_art")).selectOption({ value: "ntag424" });
  await nummer.fill(NTAG.uid);
  await dialog.getByLabel(t("terminal_karte_meta")).focus();
  await lesen(jonas, NUMMER, false);
  await expect(dialog.getByLabel(t("terminal_karte_meta"))).toHaveValue(NUMMER);
  await expect(nummer).toHaveValue(NTAG.uid);
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(dialog).toBeHidden();
  await lesen(jonas, NUMMER, false);
  await eintragen.click();
  await expect(nummer).toHaveValue("");
});

test("the dialog says that a card was read by NFC, and what is wrong with a key @terminal", async ({
  page: jonas,
  browser,
}) => {
  await jonas.addInitScript(ersatzFuerNfc, true);
  await weberMitTerminal(jonas, browser, test.info());
  const eintragen = jonas.getByRole("button", { name: t("terminal_karte_eintragen") });
  const dialog = jonas.getByRole("dialog");
  await eintragen.click();
  await dialog.getByRole("button", { name: t("terminal_karte_lesen") }).click();
  await karteAuflegen(jonas, UID_KARTE);
  await expect(dialog.getByLabel(t("terminal_karte_uid"))).toHaveValue(UID_KARTE);
  await expect(dialog.getByRole("status")).toHaveText(t("terminal_karte_gelesen"));

  await dialog.getByLabel(t("terminal_karte_art")).selectOption("ntag424");
  await dialog.getByLabel(t("terminal_karte_meta")).fill("0".repeat(32));
  await dialog.getByLabel(t("terminal_karte_datei")).fill(NTAG.datei);
  await dialog.getByRole("button", { name: t("terminal_speichern") }).click();
  await expect(dialog.getByRole("alert")).toHaveText(t("terminal_karte_ungueltig"));

  // opened again it says nothing about the last card
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(dialog).toBeHidden();
  await eintragen.click();
  await expect(dialog.getByLabel(t("terminal_karte_uid"))).toHaveValue("");
  await expect(dialog.getByRole("status")).toBeEmpty();
  await expect(dialog.getByRole("alert")).toBeHidden();
});

for (const [name, folge] of [
  ["with spaces between the bytes", anschlaege("01 02 6f 6c 8a", LESER_MS)],
  ["with two Enter", [...anschlaege(NUMMER, LESER_MS), { key: "Enter", nach: LESER_MS }]],
] as const)
  test(`a tag ${name} stamps nothing for the person still on the screen @terminal`, async ({
    page: jonas,
    browser,
  }) => {
    await weberMitTerminal(jonas, browser, test.info());
    await pinSetzen(jonas, "Sandra Kühn", "471100");
    const tablet = await tabletOeffnen(browser, test.info());
    await koppeln(jonas, tablet);
    const gestempelt: string[] = [];
    tablet.on("request", (anfrage) => {
      if (anfrage.url().endsWith("/kiosk/stempeln")) gestempelt.push(anfrage.url());
    });
    await pinTippen(tablet, "471100");
    const kommen = tablet.getByRole("button", { name: t("stempeln_kommen"), exact: true });
    // tapped while the buttons still rest: nothing is stamped, the button keeps the focus
    await kommen.click({ force: true });
    await expect(kommen).toBeFocused();
    await expect(kommen).not.toHaveAttribute("aria-disabled", "true");
    await tasten(tablet, folge);
    await tablet.getByRole("button", { name: t("kiosk_fertig") }).click();
    await expect(tablet.getByRole("region", { name: t("kiosk_pin_eingeben") })).toBeVisible();
    expect(gestempelt).toEqual([]);
  });
