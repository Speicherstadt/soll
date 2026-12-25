import { expect, test } from "@playwright/test";
import { axe, koppeln, pinSetzen, pinTippen, t, tabletOeffnen, weberMitTerminal } from "./kiosk.ts";

test.use({ locale: "de" });

test("pairs a tablet, recognises Sandra by PIN, stamps and goes back to the clock @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  await pinSetzen(jonas, "Sandra Kühn", "471100");
  const tablet = await tabletOeffnen(browser, test.info());
  await koppeln(jonas, tablet);
  await expect(tablet.getByRole("region", { name: t("kiosk_uhr") })).toContainText(
    "Weber Haustechnik",
  );
  await expect(tablet.getByRole("region", { name: t("kiosk_uhr") })).toContainText("Eingang");
  // the screen stays on (Wake Lock)
  await expect.poll(() => tablet.evaluate(() => window.__wakeLock)).toBeGreaterThan(0);

  await pinTippen(tablet, "471100");
  await expect(
    tablet.getByRole("heading", { name: t("kiosk_hallo", { name: "Sandra Kühn" }) }),
  ).toBeVisible();
  await expect(tablet.getByTestId("zustand")).toHaveText(t("stempeln_zustand_aus"));
  await axe(tablet);
  await tablet.getByRole("button", { name: t("stempeln_kommen"), exact: true }).click();
  const bestaetigt = tablet.getByRole("status", { name: t("kiosk_gestempelt") });
  await expect(bestaetigt).toContainText(/Kommen um \d\d:\d\d gestempelt/);
  await axe(tablet);
  // back to the clock by itself after five seconds
  await expect(tablet.getByRole("region", { name: t("kiosk_pin_eingeben") })).toBeVisible({
    timeout: 10_000,
  });

  // the stamp is Sandra's, from the terminal; the next tap offers Pause and Gehen
  await pinTippen(tablet, "471100");
  await expect(tablet.getByTestId("zustand")).toHaveText(/^Eingestempelt seit \d\d:\d\d$/);
  await expect(tablet.getByRole("button", { name: t("stempeln_pause_starten") })).toBeVisible();
  await expect(tablet.getByRole("button", { name: t("stempeln_gehen") })).toBeVisible();
  await tablet.getByRole("button", { name: t("kiosk_fertig") }).click();
  await expect(tablet.getByRole("region", { name: t("kiosk_pin_eingeben") })).toBeVisible();
});

test("a double tap on OK recognises Sandra and stamps nothing @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  await pinSetzen(jonas, "Sandra Kühn", "471100");
  const tablet = await tabletOeffnen(browser, test.info());
  await koppeln(jonas, tablet);
  await pinTippen(tablet, "471100");
  await tablet.getByRole("button", { name: t("stempeln_kommen"), exact: true }).click();
  const ok = tablet.getByRole("button", { name: t("kiosk_ok") });
  await expect(ok).toBeVisible({ timeout: 10_000 });
  const feld = await ok.boundingBox();
  if (!feld) throw new Error("no button to tap");
  const gestempelt: string[] = [];
  tablet.on("request", (anfrage) => {
    if (anfrage.url().endsWith("/kiosk/stempeln")) gestempelt.push(anfrage.postData() ?? "");
  });
  await pinTippen(tablet, "471100");
  const gehen = tablet.getByRole("button", { name: t("stempeln_gehen"), exact: true });
  // Gehen now stands where OK stood
  await expect(gehen).toHaveAttribute("aria-disabled", "true");
  await tablet.mouse.click(feld.x + feld.width / 2, feld.y + feld.height / 2);
  // a moment later it opens, and nothing was stamped
  await expect(gehen).not.toHaveAttribute("aria-disabled", "true");
  expect(gestempelt).toEqual([]);
});

test("recognises Max by the QR code the owner printed @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const ausgestellt = jonas.waitForResponse((antwort) =>
    antwort.url().includes("/api/v1/terminal/ausweise/"),
  );
  await jonas
    .getByRole("button", { name: t("terminal_qr_ausstellen_name", { name: "Max Peters" }) })
    .click();
  const { wert } = (await (await ausgestellt).json()) as { wert: string };
  const dialog = jonas.getByRole("dialog");
  await expect(
    dialog.getByRole("img", { name: t("terminal_qr_bild", { name: "Max Peters" }) }),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: t("terminal_drucken") })).toBeVisible();
  await axe(jonas);
  await dialog.getByRole("button", { name: t("terminal_schliessen") }).click();

  const tablet = await tabletOeffnen(browser, test.info());
  // the terminal keeps its own, larger sizes on its wide screen (#186)
  await tablet.goto("/terminal");
  expect((await tablet.getByLabel(t("kiosk_code")).boundingBox())?.height).toBe(56);
  await koppeln(jonas, tablet);
  const qrZeigen = tablet.getByRole("button", { name: t("kiosk_qr_zeigen") });
  expect((await qrZeigen.boundingBox())?.height).toBe(64);
  await qrZeigen.click();
  await expect(tablet.getByText(t("kiosk_qr_text"))).toBeVisible();
  await tablet.evaluate((qr) => {
    window.__qr = qr;
  }, wert);
  await expect(
    tablet.getByRole("heading", { name: t("kiosk_hallo", { name: "Max Peters" }) }),
  ).toBeVisible();
  // nothing was tapped before, so the first tap counts at once: no rest as after a PIN
  const kommen = tablet.getByRole("button", { name: t("stempeln_kommen"), exact: true });
  expect(await kommen.getAttribute("aria-disabled")).toBeNull();
  // the camera is off again once the code is read
  expect(await tablet.locator("video").count()).toBe(0);
  await kommen.click();
  await expect(tablet.getByRole("status", { name: t("kiosk_gestempelt") })).toBeVisible();

  const { nutzerId } = await jonas.evaluate(async () => {
    const antwort = await fetch("/api/v1/terminal/personen");
    const { personen } = (await antwort.json()) as {
      personen: { nutzerId: string; name: string }[];
    };
    return personen.find((p) => p.name === "Max Peters") ?? { nutzerId: "" };
  });
  const tag = (await (
    await jonas.request.get(`/api/v1/arbeitszeit/tag?nutzerId=${nutzerId}`)
  ).json()) as { stempelungen: { art: string; quelle: string }[] };
  expect(tag.stempelungen).toMatchObject([{ art: "kommen", quelle: "terminal" }]);
});

for (const theme of ["light", "dark"] as const) {
  test(`axe finds nothing on the terminal's clock in ${theme} @terminal`, async ({
    page: jonas,
    browser,
  }) => {
    await weberMitTerminal(jonas, browser, test.info());
    const tablet = await tabletOeffnen(browser, test.info());
    await tablet.emulateMedia({ colorScheme: theme });
    await koppeln(jonas, tablet);
    await axe(tablet);
    await pinTippen(tablet, "000000");
    await expect(tablet.getByText(t("kiosk_unbekannt", { rest: 4 }))).toBeVisible();
    await axe(tablet);
  });
}

test("a printed QR code is replaced or withdrawn only after asking @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const max = { name: "Max Peters" };
  const dialog = jonas.getByRole("dialog");
  const knopf = (name: string) => jonas.getByRole("button", { name: t(name, max) });
  const bild = dialog.getByRole("img", { name: t("terminal_qr_bild", max) });
  await knopf("terminal_qr_ausstellen_name").click();
  await expect(bild).toBeVisible();
  await dialog.getByRole("button", { name: t("terminal_schliessen") }).click();

  await knopf("terminal_qr_neu_name").click();
  await expect(dialog).toContainText(t("terminal_qr_neu_text"));
  await expect(bild).toHaveCount(0);
  await axe(jonas);
  await dialog.getByRole("button", { name: t("terminal_qr_neu"), exact: true }).click();
  await expect(bild).toBeVisible();
  await dialog.getByRole("button", { name: t("terminal_schliessen") }).click();
  await expect(knopf("terminal_qr_neu_name")).toBeFocused();

  await knopf("terminal_qr_entziehen_name").click();
  await expect(dialog).toContainText(t("terminal_qr_entziehen_text"));
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(knopf("terminal_qr_entziehen_name")).toBeFocused();
  await knopf("terminal_qr_entziehen_name").click();
  await dialog.getByRole("button", { name: t("terminal_qr_entziehen"), exact: true }).click();
  await expect(knopf("terminal_qr_ausstellen_name")).toBeVisible();
});

test("a double click issues one QR code, and one withdrawn elsewhere is no error @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const max = { name: "Max Peters" };
  const dialog = jonas.getByRole("dialog");
  const knopf = (name: string) => jonas.getByRole("button", { name: t(name, max) });
  const wege: string[] = [];
  jonas.on("request", (anfrage) => {
    if (anfrage.method() === "POST" && anfrage.url().includes("/ausweise/"))
      wege.push(anfrage.url());
  });
  await knopf("terminal_qr_ausstellen_name").dblclick();
  await expect(dialog.getByRole("img", { name: t("terminal_qr_bild", max) })).toBeVisible();
  await jonas.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(wege).toHaveLength(1);

  await jonas.request.delete(wege[0] ?? "", { headers: { origin: new URL(jonas.url()).origin } });
  await knopf("terminal_qr_entziehen_name").click();
  await dialog.getByRole("button", { name: t("terminal_qr_entziehen"), exact: true }).click();
  await expect(knopf("terminal_qr_ausstellen_name")).toBeVisible();
  await expect(jonas.getByRole("alert")).toHaveCount(0);
});

test("two QR codes replaced on a slow network are both shown, none is lost @terminal", async ({
  page: jonas,
  browser,
}) => {
  await weberMitTerminal(jonas, browser, test.info());
  const dialog = jonas.getByRole("dialog");
  const knopf = (name: string, person: string) =>
    jonas.getByRole("button", { name: t(name, { name: person }) });
  const bild = (person: string) =>
    dialog.getByRole("img", { name: t("terminal_qr_bild", { name: person }) });
  const ja = dialog.getByRole("button", { name: t("terminal_qr_neu"), exact: true });
  for (const person of ["Max Peters", "Sandra Kühn"]) {
    await knopf("terminal_qr_ausstellen_name", person).click();
    await expect(bild(person)).toBeVisible();
    await jonas.keyboard.press("Escape");
  }
  await jonas.route("**/api/v1/terminal/ausweise/**", async (route) => {
    await new Promise((weiter) => setTimeout(weiter, 1_000));
    await route.continue();
  });
  await knopf("terminal_qr_neu_name", "Max Peters").click();
  await ja.click();
  await jonas.keyboard.press("Escape");
  await knopf("terminal_qr_neu_name", "Sandra Kühn").click();
  // one at a time: the button waits for the answer about Max
  await expect(ja).toBeDisabled();
  await ja.click();
  await expect(bild("Max Peters")).toBeVisible();
  await jonas.keyboard.press("Escape");
  await expect(bild("Sandra Kühn")).toBeVisible();
  await dialog.getByRole("button", { name: t("terminal_schliessen") }).click();
  await expect(dialog).toHaveCount(0);
});
