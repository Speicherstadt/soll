import AxeBuilder from "@axe-core/playwright";
import { type CDPSession, expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, einladungAnnehmen, PASSWORT, zweiterBrowser } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

// Adding, using, renaming and removing a passkey with Chromium's virtual authenticator (#211)
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce((text, [k, v]) => text.replace(`{${k}}`, v), de[key] ?? key);

const axe = async (page: Page) => {
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations, farben).toEqual([]);
  }
};

type Geraet = { cdp: CDPSession; authenticatorId: string };

/** A phone with a fingerprint reader, whose person confirms every question */
const geraet = async (page: Page): Promise<Geraet> => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { cdp, authenticatorId };
};

/** Whether the person puts the finger on the reader; without it the browser ends as when cancelled */
const bestaetigt = ({ cdp, authenticatorId }: Geraet, isUserVerified: boolean) =>
  cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified });

const konto = async (page: Page) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_konto") }).click();
};

/** The sign-in page as on a device where nobody is signed in */
const anmeldeseite = async (page: Page) => {
  await page.context().clearCookies();
  await page.goto("/anmelden");
  // axe would find an empty page on a slow machine
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};

const anlegen = async (page: Page, name: string, passwort = PASSWORT) => {
  await page.getByRole("button", { name: t("passkey_anlegen") }).click();
  const dialog = page.getByRole("dialog", { name: t("passkey_anlegen") });
  await dialog.getByLabel(t("passkey_name"), { exact: true }).fill(name);
  await dialog.getByLabel(t("passkey_passwort")).fill(passwort);
  await dialog.getByRole("button", { name: t("passkey_anlegen") }).click();
  return dialog;
};

test("a person adds a passkey with the password and signs in with it @phone", async ({ page }) => {
  await betriebAnlegen(page);
  await geraet(page);
  await konto(page);
  await expect(page.getByText(t("passkeys_leer"))).toBeVisible();
  await axe(page);

  const dialog = await anlegen(page, "Handy", "falsch-falsch-1");
  await expect(dialog.getByRole("alert")).toHaveText(t("passkey_passwort_falsch"));
  await axe(page);
  await dialog.getByLabel(t("passkey_passwort")).fill(PASSWORT);
  await dialog.getByRole("button", { name: t("passkey_anlegen") }).click();
  await expect(dialog).toBeHidden();
  const status = page.getByText(t("passkey_angelegt", { name: "Handy" }));
  await expect(status).toBeVisible();
  const liste = page.getByRole("list", { name: t("passkeys_titel") });
  await expect(liste.getByRole("listitem")).toContainText(["Handy"]);
  await axe(page);

  await anmeldeseite(page);
  await axe(page);
  await page.getByRole("button", { name: t("anmelden_passkey") }).click();
  await expect(page).toHaveURL("/");
});

test("a person renames and removes a passkey, and it opens nothing any more @phone", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await geraet(page);
  await konto(page);
  await anlegen(page, "Handy");
  const liste = page.getByRole("list", { name: t("passkeys_titel") });
  await page
    .getByRole("button", { name: t("passkey_umbenennen_knopf", { name: "Handy" }) })
    .click();
  const umbenennen = page.getByRole("dialog", { name: t("passkey_umbenennen") });
  const feld = umbenennen.getByLabel(t("passkey_name"), { exact: true });
  await expect(feld).toHaveValue("Handy");
  await feld.fill("Diensthandy");
  await umbenennen.getByRole("button", { name: t("plan_speichern") }).click();
  await expect(liste.getByRole("listitem")).toContainText(["Diensthandy"]);

  await page.getByRole("button", { name: t("entfernen", { name: "Diensthandy" }) }).click();
  const frage = page.getByRole("dialog", { name: t("passkey_entfernen") });
  await expect(frage).toContainText("Diensthandy");
  await axe(page);
  await frage.getByRole("button", { name: t("abbrechen") }).click();
  await expect(liste.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: t("entfernen", { name: "Diensthandy" }) }).click();
  await frage.getByRole("button", { name: t("passkey_entfernen") }).click();
  await expect(page.getByText(t("passkeys_leer"))).toBeVisible();
  await expect(page.getByRole("heading", { name: t("passkeys_titel") })).toBeFocused();

  // the device still offers it, Soll no longer takes it
  await anmeldeseite(page);
  await page.getByRole("button", { name: t("anmelden_passkey") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("anmelden_passkey_unbekannt"));
  await expect(page).toHaveURL("/anmelden");
});

test("whoever cancels reads no error, and a device adds only one @phone", async ({ page }) => {
  await betriebAnlegen(page);
  const handy = await geraet(page);
  await konto(page);
  await bestaetigt(handy, false);
  const dialog = await anlegen(page, "Handy");
  await expect(dialog.getByRole("status")).toHaveText(t("passkey_abgebrochen"));
  await expect(dialog.getByRole("alert")).toHaveCount(0);

  await bestaetigt(handy, true);
  await dialog.getByRole("button", { name: t("passkey_anlegen") }).click();
  await expect(dialog).toBeHidden();
  await anlegen(page, "Nochmal");
  await expect(dialog.getByRole("alert")).toHaveText(t("passkey_vorhanden"));

  await anmeldeseite(page);
  await bestaetigt(handy, false);
  await page.getByRole("button", { name: t("anmelden_passkey") }).click();
  await expect(page.getByRole("status")).toHaveText(t("anmelden_passkey_abgebrochen"));
  await expect(page.getByRole("alert")).toHaveCount(0);
  await axe(page);
});

test("whoever left the business reads why the passkey opens nothing @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  const id = await einladungAnnehmen(page, sandra, "Sandra");
  await geraet(sandra);
  await konto(sandra);
  await expect(await anlegen(sandra, "Handy", "lange-genug-123")).toBeHidden();
  const austritt = await page.request.put(`/api/v1/mitglieder/${id}/austritt`, {
    data: { letzterTag: "2026-01-31" },
    headers: { origin: new URL(sandra.url()).origin },
  });
  expect(austritt.status()).toBe(204);

  await anmeldeseite(sandra);
  await sandra.getByRole("button", { name: t("anmelden_passkey") }).click();
  await expect(sandra.getByRole("alert")).toHaveText(t("anmelden_ausgeschieden"));
  await expect(sandra).toHaveURL("/anmelden");
  await axe(sandra);
});

test("a browser without passkeys shows no dead button @phone", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "PublicKeyCredential");
  });
  await page.goto("/anmelden");
  await expect(page.getByRole("button", { name: t("anmelden_knopf"), exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t("anmelden_passkey") })).toHaveCount(0);
  await betriebAnlegen(page);
  await konto(page);
  await expect(page.getByText(t("passkeys_nicht_moeglich"))).toBeVisible();
  await expect(page.getByRole("button", { name: t("passkey_anlegen") })).toHaveCount(0);
  await axe(page);
});

test("in Arabic and 320 px wide nothing runs over", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await betriebAnlegen(page);
  await geraet(page);
  await konto(page);
  await anlegen(page, "Diensthandy-mit-einem-sehr-langen-Namen-ohne-Leerzeichen-1");
  await expect(page.getByRole("list", { name: t("passkeys_titel") })).toBeVisible();
  const passt = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
  expect(await passt()).toBe(true);
  await page.getByRole("button", { name: /entfernen$/ }).click();
  const frage = page.getByRole("dialog", { name: t("passkey_entfernen") });
  const rand = (await frage.boundingBox())?.x ?? 0;
  const knopf = await frage.getByRole("button", { name: t("abbrechen") }).boundingBox();
  expect(knopf?.x).toBeGreaterThan(rand);
  await page.evaluate(() => localStorage.setItem("PARAGLIDE_LOCALE", "ar"));
  await page.reload();
  const ar = messagesOf("ar");
  await page.getByRole("tab", { name: ar.einstellungen_tab_konto ?? "" }).click();
  await expect(page.getByRole("list", { name: ar.passkeys_titel ?? "" })).toBeVisible();
  expect(await passt()).toBe(true);
  await anmeldeseite(page);
  await expect(page.getByRole("button", { name: ar.anmelden_passkey ?? "" })).toBeVisible();
  expect(await passt()).toBe(true);
});
