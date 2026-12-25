import { expect, type Page, test } from "@playwright/test";
import { ALLE_MODULE, betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";

// Edge cases of the setup assistant's own logic (BAULISTE.md S-303): going back and forth, double
// clicks, a failing last step, and what a form shows after it was sent
test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string | number> = {}) =>
  Object.entries(werte).reduce(
    (text, [k, v]) => text.replaceAll(`{${k}}`, String(v)),
    de[key] ?? key,
  );

const weiter = (page: Page) => page.getByRole("button", { name: t("einrichtung_weiter") }).click();

/** An owner whose business is saved but not set up, on the first step of the assistant */
const amAnfang = async (page: Page, fragen = ALLE_MODULE) => {
  await betriebAnlegen(page, fragen, false);
  await page.goto("/einrichtung");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("betrieb_titel"));
};

/** From the first step to the invitations, with one site, one model and the given people */
const bisZuDenEinladungen = async (page: Page, csv: string) => {
  await amAnfang(page);
  await weiter(page);
  await page.getByLabel(t("standort_name"), { exact: true }).fill("Werkstatt");
  await page.getByRole("button", { name: t("standort_hinzufuegen") }).click();
  await expect(page.getByRole("list", { name: t("standorte_liste") })).toContainText("Werkstatt");
  await weiter(page);
  await page.getByRole("form", { name: "Vollzeit" }).getByRole("button").click();
  await expect(page.getByRole("list", { name: t("modelle_liste") })).toBeVisible();
  await weiter(page);
  await page.getByLabel(t("csv_text")).fill(csv);
  await page.getByRole("button", { name: t("csv_uebernehmen") }).click();
  await weiter(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("einladungen_titel"));
};

test("the invitation links stay after going back a step and on again", async ({ page }) => {
  await bisZuDenEinladungen(page, "Name\nSandra Kühn\nMax Brandt");
  await page.getByRole("button", { name: t("einladungen_erstellen") }).click();
  const links = page.getByRole("list", { name: t("einladungen_liste") }).getByRole("textbox");
  await expect(links).toHaveCount(2);
  const vorher = await links.evaluateAll((felder) =>
    felder.map((feld) => (feld as HTMLInputElement).value),
  );
  await page.getByRole("button", { name: t("einrichtung_zurueck") }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("mitarbeiter_titel"));
  await weiter(page);
  // the links are shown once only: lost here, the people could never be given theirs
  await expect(links).toHaveCount(2);
  expect(
    await links.evaluateAll((felder) => felder.map((feld) => (feld as HTMLInputElement).value)),
  ).toEqual(vorher);
});

test("finishing with people still without a link asks first, and only then lets the list go", async ({
  page,
}) => {
  await bisZuDenEinladungen(page, "Name\nSandra Kühn\nMax Brandt");
  const abschliessen = page.getByRole("button", { name: t("einrichtung_abschliessen") });
  await abschliessen.click();
  // the list lives only in this page (#152): finished silently, the people were lost
  await expect(page.getByRole("alert")).toContainText(t("einladungen_nachfrage", { anzahl: 2 }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t("einladungen_titel"));
  await page.getByRole("button", { name: t("einladungen_ohne_abschliessen") }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a double click on creating the links invites each person once", async ({ page }) => {
  await bisZuDenEinladungen(page, "Name\nSandra Kühn\nMax Brandt");
  let anfragen = 0;
  page.on("request", (anfrage) => {
    if (anfrage.url().endsWith("/api/v1/einladungen/liste")) anfragen += 1;
  });
  await page.getByRole("button", { name: t("einladungen_erstellen") }).dblclick();
  const links = page.getByRole("list", { name: t("einladungen_liste") }).getByRole("textbox");
  await expect(links).toHaveCount(2);
  await page.waitForLoadState("networkidle");
  expect(anfragen).toBe(1);
  await expect(links).toHaveCount(2);
});

test("after a site is added, the Land shown is the Land the next site gets", async ({ page }) => {
  await amAnfang(page);
  await weiter(page);
  const land = page.getByLabel(t("betrieb_land"));
  await expect(land).toHaveValue("HH");
  await page.getByLabel(t("standort_name"), { exact: true }).fill("Werkstatt");
  await page.getByRole("button", { name: t("standort_hinzufuegen") }).click();
  await expect(page.getByRole("list", { name: t("standorte_liste") })).toContainText("Werkstatt");
  await page.getByLabel(t("standort_name"), { exact: true }).fill("Lager");
  const shown = await land.inputValue();
  const gesendet = page.waitForRequest(
    (anfrage) => anfrage.url().endsWith("/api/v1/standorte") && anfrage.method() === "POST",
  );
  await page.getByRole("button", { name: t("standort_hinzufuegen") }).click();
  expect((await gesendet).postDataJSON().land).toBe(shown);
});

test("finishing the setup fails: the step says so and stays", async ({ page }) => {
  await amAnfang(page, { ...ALLE_MODULE, beschaeftigte: false });
  await page.route("**/api/v1/einrichtung/abschliessen", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: '{"fehler":"x"}' }),
  );
  await page.getByRole("button", { name: t("einrichtung_abschliessen") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("fehler_speichern"));
  await expect(page).toHaveURL("/einrichtung");
});

test("a name of only spaces joins no list, so it cannot block the invitations of the others", async ({
  page,
}) => {
  await bisZuDenEinladungen(page, "Name\nSandra Kühn");
  await page.getByRole("button", { name: t("einrichtung_zurueck") }).click();
  await page.getByLabel(t("person_name"), { exact: true }).fill("   ");
  await page.getByRole("button", { name: t("person_hinzufuegen") }).click();
  await expect(
    page.getByRole("list", { name: t("mitarbeiter_liste") }).getByRole("listitem"),
  ).toHaveCount(1);
  await weiter(page);
  await page.getByRole("button", { name: t("einladungen_erstellen") }).click();
  await expect(
    page.getByRole("list", { name: t("einladungen_liste") }).getByRole("textbox"),
  ).toHaveCount(1);
});

test("a list longer than one request takes is invited whole", async ({ page }) => {
  const csv = ["Name", ...Array.from({ length: 200 }, (_, i) => `Person ${i + 1}`)].join("\n");
  await bisZuDenEinladungen(page, csv);
  await page.getByRole("button", { name: t("einrichtung_zurueck") }).click();
  await page.getByLabel(t("person_name"), { exact: true }).fill("Leon Brandt");
  await page.getByRole("button", { name: t("person_hinzufuegen") }).click();
  await weiter(page);
  await expect(page.getByText(t("einladungen_offen", { anzahl: 201 }))).toBeVisible();
  await page.getByRole("button", { name: t("einladungen_erstellen") }).click();
  await expect(
    page.getByRole("list", { name: t("einladungen_liste") }).getByRole("textbox"),
  ).toHaveCount(201);
});

test("38,5 hours a week are stored as whole minutes that sum to the week", async ({ page }) => {
  await amAnfang(page);
  await weiter(page);
  await page.getByLabel(t("standort_name"), { exact: true }).fill("Werkstatt");
  await page.getByRole("button", { name: t("standort_hinzufuegen") }).click();
  await expect(page.getByRole("list", { name: t("standorte_liste") })).toContainText("Werkstatt");
  await weiter(page);
  const vollzeit = page.getByRole("form", { name: "Vollzeit" });
  await vollzeit.getByLabel(t("modell_stunden")).fill("38,5");
  const gesendet = page.waitForRequest(
    (a) => a.url().endsWith("/api/v1/arbeitszeit/modelle") && a.method() === "POST",
  );
  await vollzeit.getByLabel(t("modell_urlaub")).fill("28,3");
  await vollzeit.getByRole("button").click();
  // the message stands at the field, and the field has the focus to correct it
  const urlaub = vollzeit.getByLabel(t("modell_urlaub"));
  await expect(urlaub).toHaveAccessibleDescription(new RegExp(t("fehler_urlaubstage")));
  await expect(urlaub).toHaveAttribute("aria-invalid", "true");
  await expect(urlaub).toBeFocused();
  await urlaub.fill("400");
  await vollzeit.getByRole("button").click();
  await expect(urlaub).toHaveAccessibleDescription(new RegExp(t("fehler_urlaubstage")));
  // without fixed days the account has no entitlement, so there the field would promise one
  await expect(
    page.getByRole("form", { name: t("vorlage_minijob") }).getByLabel(t("modell_urlaub")),
  ).toHaveCount(0);
  await vollzeit.getByLabel(t("modell_urlaub")).fill("28,5");
  await vollzeit.getByRole("button").click();
  const { sollMinuten, urlaubHalbtage } = (await gesendet).postDataJSON();
  expect(sollMinuten).toEqual([462, 462, 462, 462, 462, 0, 0]);
  expect(urlaubHalbtage).toBe(57);
  const liste = page.getByRole("list", { name: t("modelle_liste") });
  await expect(liste).toContainText("38:30");
  await expect(liste).toContainText("28,5 Tage Urlaub im Jahr");
});

/** Holds the requests for links until the returned function is called */
const linksAufhalten = async (page: Page) => {
  let freigeben = () => {};
  const frei = new Promise<void>((resolve) => {
    freigeben = resolve;
  });
  await page.route("**/api/v1/einladungen/liste", async (route) => {
    await frei;
    await route.continue();
  });
  return freigeben;
};

test("going back while the links are made loses no one added in the meantime", async ({ page }) => {
  await bisZuDenEinladungen(page, "Name\nSandra Kühn");
  const freigeben = await linksAufhalten(page);
  const angefragt = page.waitForRequest((a) => a.url().endsWith("/api/v1/einladungen/liste"));
  await page.getByRole("button", { name: t("einladungen_erstellen") }).click();
  await angefragt;
  const zurueck = page.getByRole("button", { name: t("einrichtung_zurueck") });
  // either the way back waits for the links, or whoever is added there stays on the list
  if (await zurueck.isEnabled()) {
    await zurueck.click();
    await page.getByLabel(t("person_name"), { exact: true }).fill("Leon Brandt");
    await page.getByRole("button", { name: t("person_hinzufuegen") }).click();
    freigeben();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("list", { name: t("mitarbeiter_liste") })).toContainText(
      "Leon Brandt",
    );
  } else {
    freigeben();
    await expect(
      page.getByRole("list", { name: t("einladungen_liste") }).getByRole("textbox"),
    ).toHaveCount(1);
  }
});

test("finishing while the links are made does not leave before they are shown", async ({
  page,
}) => {
  await bisZuDenEinladungen(page, "Name\nSandra Kühn");
  const freigeben = await linksAufhalten(page);
  const angefragt = page.waitForRequest((a) => a.url().endsWith("/api/v1/einladungen/liste"));
  await page.getByRole("button", { name: t("einladungen_erstellen") }).click();
  await angefragt;
  const abschliessen = page.getByRole("button", { name: t("einrichtung_abschliessen") });
  if (await abschliessen.isEnabled()) await abschliessen.click({ timeout: 2000 });
  freigeben();
  // the links are shown once only: the page must still be there to show them
  await expect(
    page.getByRole("list", { name: t("einladungen_liste") }).getByRole("textbox"),
  ).toHaveCount(1);
  await expect(page).toHaveURL("/einrichtung");
});

test("a site or model that could not be removed stays, and the step says so", async ({ page }) => {
  await betriebAnlegen(page, ALLE_MODULE, false);
  await senden(page, "POST", "/api/v1/standorte", { name: "Elbe", land: "HH" });
  await senden(page, "POST", "/api/v1/arbeitszeit/modelle", {
    name: "Aushilfe",
    sollMinuten: [0, 0, 0, 0, 0, 0, 0],
    lohnArt: "stunde",
    lohnCent: null,
    minijob: false,
  });
  await page.route(/\/(standorte|modelle)\/[^/]+$/, (route) =>
    route.fulfill({ status: 409, json: { fehler: "in_benutzung" } }),
  );
  await page.goto("/einrichtung");
  await weiter(page);
  await page.getByRole("button", { name: t("standort_entfernen", { name: "Elbe" }) }).click();
  await expect(page.getByRole("alert")).toHaveText(t("fehler_entfernen", { name: "Elbe" }));
  await expect(page.getByRole("list", { name: t("standorte_liste") })).toContainText("Elbe");
  await weiter(page);
  await page.getByRole("button", { name: t("modell_entfernen", { name: "Aushilfe" }) }).click();
  await expect(page.getByRole("alert")).toHaveText(t("fehler_entfernen", { name: "Aushilfe" }));
});
