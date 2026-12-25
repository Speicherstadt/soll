import { type Browser, expect, type Page, test } from "@playwright/test";
import { koppeln, pinSetzen, t, tabletOeffnen, weberMitTerminal } from "./kiosk.ts";
import {
  anschlaege,
  karteWartet,
  LESER_MS,
  lesen,
  MENSCH_MS,
  NUMMER,
  NUMMER_HEX,
  pinBeobachten,
  pinBliebLeer,
  pinTastatur,
  tastatur,
  tasten,
} from "./leser.ts";
import { karteEintragen } from "./nfc.ts";
import { ohneNetzBereit, ohneNetzStempeln, stempelVon } from "./ohneNetz.ts";

test.use({ locale: "de" });

const SANDRA = "471100";
const MAX = "583920";

/** Sandra and Max with a PIN and a tag each, and a paired terminal without NFC, as on a desktop */
const mitKarten = async (jonas: Page, browser: Browser) => {
  await weberMitTerminal(jonas, browser, test.info());
  await pinSetzen(jonas, "Sandra Kühn", SANDRA);
  await pinSetzen(jonas, "Max Peters", MAX);
  await karteEintragen(jonas, { name: "Sandra Kühn", uid: NUMMER });
  await karteEintragen(jonas, { name: "Max Peters", uid: NUMMER_HEX });
  const tablet = await tabletOeffnen(browser, test.info());
  await koppeln(jonas, tablet);
  await pinBeobachten(tablet);
  return tablet;
};

const hallo = (tablet: Page, name: string) =>
  tablet.getByRole("heading", { name: t("kiosk_hallo", { name }) });

test("the owner enters a tag with the reader and its person stamps with tag and PIN @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  await pinSetzen(jonas, "Sandra Kühn", SANDRA);
  const eintragen = jonas.getByRole("button", { name: t("terminal_karte_eintragen") });
  const dialog = jonas.getByRole("dialog");
  const nummer = dialog.getByLabel(t("terminal_karte_uid"));
  const speichern = dialog.getByRole("button", { name: t("terminal_speichern") });

  await eintragen.click();
  await dialog.getByLabel(t("terminal_karte_person")).selectOption({ label: "Sandra Kühn" });
  // the reader's Enter fills the field, it does not save: the owner checks the person first
  await nummer.fill("12");
  await lesen(jonas, NUMMER);
  await expect(nummer).toHaveValue(NUMMER);
  await expect(dialog).toBeVisible();
  await expect(jonas.getByText(t("terminal_karten_keine"))).toBeVisible();
  await speichern.click();
  await expect(dialog).toBeHidden();
  await expect(jonas.getByRole("table", { name: t("terminal_karten_titel") })).toContainText(
    "Sandra Kühn",
  );

  // the same tag for Max is refused
  await eintragen.click();
  await dialog.getByLabel(t("terminal_karte_person")).selectOption({ label: "Max Peters" });
  await nummer.focus();
  await lesen(jonas, NUMMER);
  await speichern.click();
  await expect(dialog.getByRole("alert")).toHaveText(t("terminal_karte_vergeben"));

  // the next tag is a new try; a number too short says what fits, nothing about keys
  await lesen(jonas, NUMMER_HEX);
  await expect(dialog.getByRole("alert")).toBeHidden();
  await expect(dialog.getByRole("status")).toHaveText(t("terminal_karte_gelesen"));
  await nummer.fill("4711");
  await expect(dialog.getByRole("status")).toBeEmpty();
  await speichern.click();
  await expect(dialog.getByRole("alert")).toHaveText(t("terminal_karte_ungueltig_uid"));
  await dialog.getByRole("button", { name: t("abbrechen") }).click();

  const tablet = await tabletOeffnen(browser, test.info());
  await koppeln(jonas, tablet);
  await pinBeobachten(tablet);
  await lesen(tablet, NUMMER);
  await karteWartet(tablet);
  await pinBliebLeer(tablet);
  await pinTastatur(tablet, SANDRA);
  await expect(hallo(tablet, "Sandra Kühn")).toBeVisible();
  await tablet.getByRole("button", { name: t("stempeln_kommen"), exact: true }).click();
  await expect(tablet.getByRole("status", { name: t("kiosk_gestempelt") })).toBeVisible();
});

test("a tag read while the person is in focus keeps the person; typed text still saves with Enter @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  await jonas.getByRole("button", { name: t("terminal_karte_eintragen") }).click();
  const dialog = jonas.getByRole("dialog");
  const person = dialog.getByLabel(t("terminal_karte_person"));
  await person.selectOption({ label: "Sandra Kühn" });
  const gewaehlt = await person.inputValue();
  await person.focus();
  // a letter typed into the list chooses the next name that begins with it, here Max
  await tasten(jonas, anschlaege("m0a26f6c8a", LESER_MS));
  await expect(dialog.getByLabel(t("terminal_karte_uid"))).toHaveValue("m0a26f6c8a");
  expect(await person.inputValue()).toBe(gewaehlt);

  await dialog.getByLabel(t("terminal_karte_uid")).fill("");
  await dialog.getByLabel(t("terminal_karte_uid")).focus();
  await tasten(jonas, anschlaege(NUMMER, MENSCH_MS));
  await expect(dialog).toBeHidden();
});

test("tells reader and person apart: speed, mixed keys, two tags, focus, no Enter @terminal", async ({
  page: jonas,
  browser,
}) => {
  test.slow();
  const tablet = await mitKarten(jonas, browser);
  const fertig = tablet.getByRole("button", { name: t("kiosk_fertig") });

  await test.step("a PIN typed as fast as a person can stays a PIN", async () => {
    await pinTastatur(tablet, SANDRA);
    await expect(hallo(tablet, "Sandra Kühn")).toBeVisible();
  });

  await test.step("a tag read with a button in focus presses nothing", async () => {
    await fertig.focus();
    await lesen(tablet, NUMMER_HEX);
    await expect(hallo(tablet, "Sandra Kühn")).toBeVisible();
    // a person's Enter, as soon after the reader's as a person can, presses it
    await tasten(tablet, [...anschlaege(NUMMER_HEX, LESER_MS), { key: "Enter", nach: MENSCH_MS }]);
    await expect(tablet.getByRole("region", { name: t("kiosk_pin_eingeben") })).toBeVisible();
    await tablet
      .getByRole("button", { name: t("kiosk_ziffer", { ziffer: 7 }), exact: true })
      .focus();
    await pinBeobachten(tablet);
    await lesen(tablet, NUMMER_HEX);
    await karteWartet(tablet);
    await pinBliebLeer(tablet);
    // the PIN that follows goes in although the button still had the focus
    await pinTastatur(tablet, MAX);
    await expect(hallo(tablet, "Max Peters")).toBeVisible();
    await fertig.click();
  });

  await test.step("a PIN begun before the tag goes on after it, also when the tag is read twice", async () => {
    const tag = [{ key: "0", nach: MENSCH_MS }, ...anschlaege(NUMMER.slice(1), LESER_MS)];
    await tasten(tablet, [
      ...anschlaege(SANDRA.slice(0, 2), MENSCH_MS, false),
      ...tag,
      ...anschlaege(SANDRA.slice(2, 4), MENSCH_MS, false),
      ...tag,
      ...anschlaege(SANDRA.slice(4), MENSCH_MS),
    ]);
    await expect(hallo(tablet, "Sandra Kühn")).toBeVisible();
    await fertig.click();
  });

  await test.step("of two tags one after the other the last one counts", async () => {
    await tasten(tablet, [
      ...anschlaege(NUMMER, LESER_MS),
      ...anschlaege(NUMMER_HEX, LESER_MS),
      ...anschlaege(MAX, MENSCH_MS),
    ]);
    await expect(hallo(tablet, "Max Peters")).toBeVisible();
    await fertig.click();
  });

  await test.step("a reader without Enter at the end", async () => {
    await pinBeobachten(tablet);
    await lesen(tablet, NUMMER, false);
    await karteWartet(tablet);
    await pinBliebLeer(tablet);
    await pinTastatur(tablet, SANDRA);
    await expect(hallo(tablet, "Sandra Kühn")).toBeVisible();
  });
});

test("an unknown tag counts once, with the PIN, toward the lock @terminal", async ({
  page: jonas,
  browser,
}) => {
  const tablet = await mitKarten(jonas, browser);
  await lesen(tablet, "0009999999");
  await karteWartet(tablet);
  await pinTastatur(tablet, SANDRA);
  await expect(tablet.getByText(t("kiosk_unbekannt", { rest: 4 }))).toBeVisible();
  // a PIN alone still works, so the tag itself was no wrong PIN
  await lesen(tablet, "0009999999");
  await karteWartet(tablet);
  await pinTastatur(tablet, MAX);
  await expect(tablet.getByText(t("kiosk_unbekannt", { rest: 3 }))).toBeVisible();
});

test("without a network a tag with PIN waits like an NFC card @terminal", async ({
  page: jonas,
  browser,
}) => {
  test.slow();
  const tablet = await mitKarten(jonas, browser);
  await tastatur(tablet);
  await ohneNetzBereit(tablet);
  await lesen(tablet, NUMMER);
  await karteWartet(tablet);
  await pinTastatur(tablet, SANDRA);
  await ohneNetzStempeln(tablet, "stempeln_kommen", "Kommen", 1);
  await tablet.context().setOffline(false);
  await expect(tablet.getByTestId("wartend")).toBeHidden({ timeout: 40_000 });
  expect(await stempelVon(jonas, "Sandra Kühn")).toEqual([["kommen", "terminal", true]]);
});
