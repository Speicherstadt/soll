import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  betriebAnlegen,
  einladungAnnehmen,
  einladungsLink,
  senden,
  zweiterBrowser,
} from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema, uebergaengeFertig } from "./thema.ts";

// A person's role and last day, and revoking open invitations (#180): Einstellungen › Personen
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, name = "") => (de[key] ?? key).replace("{name}", name);

const axe = async (page: Page) => {
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations, farben).toEqual([]);
  }
};

const zuPersonen = async (page: Page) => {
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_personen") }).click();
};

const knopf = (page: Page, key: string, name = "") =>
  page.getByRole("button", { name: t(key, name), exact: true });

const gestern = () => {
  const berlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" });
  return berlin.format(Date.now() - 24 * 60 * 60 * 1000);
};

const anmelden = async (page: Page, kennung: string) => {
  await page.goto("/anmelden");
  await page.getByLabel(t("anmelden_kennung")).fill(kennung);
  await page.getByLabel(t("passwort_label")).fill("lange-genug-123");
  await page.getByRole("button", { name: t("anmelden_knopf"), exact: true }).click();
};

test("the owner enters a last day, which ends the access, and takes it back @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");
  await senden(sandra, "POST", "/api/v1/arbeitszeit/stempelungen", { art: "kommen" });

  await zuPersonen(page);
  const liste = page.getByRole("table", { name: t("personen_titel") });
  await knopf(page, "person_bearbeiten_fuer", "Sandra").click();
  const dialog = page.getByRole("dialog");
  const angabe = await dialog.getByText(/^Benutzername: sandra/).textContent();
  const benutzername = angabe?.split(": ")[1] ?? "";
  await axe(page);
  await dialog.getByRole("button", { name: t("austritt_eintragen") }).click();
  await expect(dialog).toContainText(t("austritt_endet"));
  await expect(dialog).toContainText(t("austritt_bleibt"));
  await uebergaengeFertig(page);
  await axe(page);

  // today: still at work until midnight
  await dialog.getByRole("button", { name: t("austritt_eintragen") }).click();
  await expect(dialog).toHaveCount(0);
  await expect(liste).toContainText(/Sandra.*Letzter Tag/);
  expect((await sandra.request.get("/api/v1/betrieb")).status()).toBe(200);

  await knopf(page, "person_bearbeiten_fuer", "Sandra").click();
  await dialog.getByRole("button", { name: t("austritt_aendern") }).click();
  await dialog.getByLabel(t("austritt_tag"), { exact: true }).fill(gestern());
  await dialog.getByRole("button", { name: t("austritt_aendern") }).click();
  await expect(liste).not.toContainText("Sandra");
  expect((await sandra.request.get("/api/v1/betrieb")).status()).toBe(401);
  await anmelden(sandra, benutzername);
  await expect(sandra.getByRole("alert")).toHaveText(t("anmelden_ausgeschieden"));

  await page.getByText("Ausgeschieden (1)").click();
  await axe(page);
  await knopf(page, "austritt_aendern_fuer", "Sandra").click();
  await dialog.getByRole("button", { name: t("austritt_zuruecknehmen") }).click();
  await expect(liste).toContainText("Sandra");
  await expect(liste).not.toContainText("Letzter Tag");
  await anmelden(sandra, benutzername);
  await expect(sandra).toHaveURL(/\/$/);
});

test("the owner revokes an open invitation, and its link is dead @phone", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const link = await einladungsLink(page, "Max Brandt");
  await zuPersonen(page);
  const offene = page.getByRole("list", { name: t("einladungen_offene_titel") });
  await expect(offene).toContainText("Max Brandt");
  await expect(offene).toContainText(/Mitarbeiter · gilt bis .* · von Jonas Weber/);
  await axe(page);

  await knopf(page, "einladung_widerrufen_fuer", "Max Brandt").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(t("einladung_widerrufen_text", "Max Brandt"));
  await axe(page);
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(knopf(page, "einladung_widerrufen_fuer", "Max Brandt")).toBeFocused();
  await knopf(page, "einladung_widerrufen_fuer", "Max Brandt").click();
  await dialog.getByRole("button", { name: t("einladung_widerrufen") }).click();
  await expect(offene).toHaveCount(0);
  await expect(page.getByRole("heading", { name: t("personen_titel"), exact: true })).toBeFocused();

  const max = await zweiterBrowser(browser, info);
  await max.goto(link);
  await expect(max.getByRole("alert")).toHaveText(t("einladung_ungueltig"));
});

test("a link just made disappears when its invitation is revoked", async ({ page }) => {
  await betriebAnlegen(page);
  await zuPersonen(page);
  await page.getByLabel(t("person_name")).fill("Lea Hansen");
  await page.getByRole("button", { name: t("personen_einladen"), exact: true }).click();
  const link = page.getByRole("textbox", { name: t("einladung_link", "Lea Hansen") });
  await expect(link).toBeVisible();
  await knopf(page, "einladung_widerrufen_fuer", "Lea Hansen").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("einladung_widerrufen") })
    .click();
  await expect(link).toHaveCount(0);
});

test("a new role counts at once in an open session; the last owner keeps theirs", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const tom = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, tom, "Tom");
  const lea = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, lea, "Lea");
  expect((await tom.request.get("/api/v1/mitglieder")).status()).toBe(403);

  await zuPersonen(page);
  const dialog = page.getByRole("dialog");
  const rolleGeben = async (name: string, rolle: string) => {
    await knopf(page, "person_bearbeiten_fuer", name).click();
    await dialog.getByLabel(t("person_rolle")).selectOption(rolle);
    await dialog.getByRole("button", { name: t("person_rolle_speichern") }).click();
  };
  await rolleGeben("Tom", "planer");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Tom/ })).toContainText(t("rolle_planer"));

  // Tom's session is the same one; a planner edits employees and externals, without a last day
  await zuPersonen(tom);
  await expect(knopf(tom, "person_bearbeiten_fuer", "Lea")).toBeVisible();
  await expect(knopf(tom, "person_bearbeiten_fuer", "Jonas Weber")).toHaveCount(0);
  await expect(knopf(tom, "person_bearbeiten_fuer", "Tom")).toHaveCount(0);
  await knopf(tom, "person_bearbeiten_fuer", "Lea").click();
  await expect(tom.getByRole("dialog").getByRole("option")).toHaveCount(2);
  await expect(knopf(tom, "austritt_eintragen")).toHaveCount(0);

  await rolleGeben("Jonas Weber", "planer");
  await expect(dialog.getByRole("alert")).toHaveText(t("person_fehler_letzter_inhaber"));
  await dialog.getByRole("button", { name: t("abbrechen") }).click();

  // with a second owner Jonas may step back, and the app follows their new rights
  await rolleGeben("Tom", "inhaber");
  await expect(page.getByRole("row", { name: /Tom/ })).toContainText(t("rolle_inhaber"));
  await rolleGeben("Jonas Weber", "mitarbeiter");
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/einstellungen");
  await expect(page.getByRole("tab", { name: t("einstellungen_tab_konto") })).toBeVisible();
  await expect(page.getByRole("tab", { name: t("einstellungen_tab_personen") })).toHaveCount(0);
});

test("the Prüfexport for everyone and the times keep someone who left", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");
  await senden(sandra, "POST", "/api/v1/arbeitszeit/stempelungen", { art: "kommen" });
  const { mitglieder } = await (await page.request.get("/api/v1/mitglieder")).json();
  const id = mitglieder.find((m: { name: string }) => m.name === "Sandra").nutzerId as string;
  await page.goto("/zeiten");
  const wahl = page.getByLabel(t("zeiten_person"), { exact: true });
  await expect(wahl.getByRole("option", { name: "Sandra" })).toHaveCount(1);
  const csv = page.getByRole("link", { name: t("pruefexport_csv") });
  await page.getByRole("link", { name: t("pruefexport_titel") }).click();
  await expect(csv).toHaveAttribute("href", new RegExp(id));

  const weg = await page.request.put(`/api/v1/mitglieder/${id}/austritt`, {
    data: { letzterTag: gestern() },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(weg.status()).toBe(204);
  await page.reload();
  await expect(csv).toBeVisible();
  await expect.soft(csv, "„Alle“ im Prüfexport").toHaveAttribute("href", new RegExp(id));
  await page.goto("/zeiten");
  await expect(wahl).toBeVisible();
  await expect.soft(wahl.getByRole("option", { name: "Sandra" }), "Zeiten").toHaveCount(1);
});

test("closing the last-day dialog gives the focus back to „Bearbeiten“", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");
  await zuPersonen(page);
  const knopf = page.getByRole("button", { name: "Bearbeiten: Sandra" });
  await knopf.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(knopf).toBeFocused();
  await knopf.click();
  await dialog.getByRole("button", { name: t("austritt_eintragen") }).click();
  await expect(dialog).toContainText(t("austritt_bleibt"));
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(dialog).toHaveCount(0);
  await expect(knopf).toBeFocused();
});

test("an empty or half-typed last day is refused at the field and never saved", async ({
  page,
  browser,
}, info) => {
  await betriebAnlegen(page);
  const sandra = await zweiterBrowser(browser, info);
  await einladungAnnehmen(page, sandra, "Sandra");
  await zuPersonen(page);
  await knopf(page, "person_bearbeiten_fuer", "Sandra").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: t("austritt_eintragen") }).click();
  const tag = dialog.getByLabel(t("austritt_tag"), { exact: true });
  const gesendet: string[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() === "PUT") gesendet.push(anfrage.url());
  });
  const meldung = () => tag.evaluate((feld: HTMLInputElement) => feld.validationMessage);
  for (const text of ["", "31.1"]) {
    await tag.fill(text);
    await dialog.getByRole("button", { name: t("austritt_eintragen") }).click();
    await expect(tag).toBeFocused();
    expect(await meldung(), text).not.toBe("");
  }
  await expect(dialog).toBeVisible();
  expect(gesendet).toEqual([]);
});
