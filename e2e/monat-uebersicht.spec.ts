import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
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

const AZ = "/api/v1/arbeitszeit";

/** The month before this one in Berlin */
const vormonat = () => {
  const heute = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(Date.now());
  const [jahr, monat] = heute.split("-").map(Number) as [number, number];
  return monat === 1 ? `${jahr - 1}-12` : `${jahr}-${String(monat - 1).padStart(2, "0")}`;
};

/** The owner Jonas in his browser with three fitters who each worked on the 6th; Tom without a break */
const weber = async (jonas: Page, browser: Browser) => {
  await betriebAnlegen(jonas);
  const modell = await senden(jonas, "POST", `${AZ}/modelle`, {
    name: "Vollzeit",
    sollMinuten: [480, 480, 480, 480, 480, 0, 0],
    lohnArt: "monat",
    lohnCent: null,
    minijob: false,
    gueltigAb: "2026-01-01",
  });
  const monat = vormonat();
  const personen: Record<string, { page: Page; nutzerId: string }> = {};
  for (const name of ["Lea Brandt", "Sandra Kühn", "Tom Fischer"]) {
    const page = await zweiterBrowser(browser, test.info());
    const nutzerId = await einladungAnnehmen(jonas, page, name);
    await senden(jonas, "PUT", `${AZ}/personen/${nutzerId}/modell`, {
      modellId: modell.modellId,
      gueltigAb: `${monat}-01`,
    });
    const pause =
      name === "Tom Fischer"
        ? []
        : ([
            ["pause_beginn", "12:00"],
            ["pause_ende", "12:30"],
          ] as const);
    for (const [art, uhrzeit] of [["kommen", "08:00"], ...pause, ["gehen", "16:30"]] as const)
      await senden(jonas, "POST", `${AZ}/stempelungen/nachtrag`, {
        nutzerId,
        art,
        zeitpunkt: Date.parse(`${monat}-06T${uhrzeit}:00Z`),
        grund: "Stundenzettel auf Papier",
      });
    await senden(page, "POST", `${AZ}/monat/bestaetigen`, { monat });
    personen[name.split(" ")[0] ?? ""] = { page, nutzerId };
  }
  return { monat, personen };
};

const zeile = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });
const waehlen = (name: string) => t("monat_alle_waehlen", { name });

test("the owner closes the months without a finding together and sees who is left open @phone", async ({
  page: jonas,
  browser,
}) => {
  test.slow();
  const { monat, personen } = await weber(jonas, browser);
  await jonas.goto("/monat");
  await jonas.getByRole("link", { name: t("monat_alle_titel") }).click();
  await expect(zeile(jonas, "Sandra Kühn")).toContainText("Bestätigt");
  await expect(zeile(jonas, "Tom Fischer")).toContainText(
    t("monat_alle_verstoesse", { anzahl: "2" }),
  );
  // a finding or no confirmation: only the way to the month itself, no box
  await expect(jonas.getByRole("checkbox", { name: waehlen("Tom Fischer") })).toHaveCount(0);
  await expect(jonas.getByRole("checkbox", { name: waehlen("Jonas Weber") })).toHaveCount(0);
  // nothing is chosen beforehand
  await expect(jonas.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(
    jonas.getByRole("button", { name: t("monat_alle_abschliessen", { anzahl: "0" }) }),
  ).toBeDisabled();

  await jonas.getByText(t("monat_alle_unauffaellige", { anzahl: "2" })).click();
  await expect(jonas.getByRole("checkbox", { name: waehlen("Lea Brandt") })).toBeChecked();
  // Lea's month changes after the list was loaded: her confirmation no longer holds
  await senden(jonas, "POST", `${AZ}/stempelungen/nachtrag`, {
    nutzerId: personen.Lea?.nutzerId,
    art: "kommen",
    zeitpunkt: Date.parse(`${monat}-07T08:00:00Z`),
    grund: "vergessen",
  });
  await senden(jonas, "POST", `${AZ}/stempelungen/nachtrag`, {
    nutzerId: personen.Lea?.nutzerId,
    art: "gehen",
    zeitpunkt: Date.parse(`${monat}-07T12:00:00Z`),
    grund: "vergessen",
  });

  const schliessen = jonas.getByRole("button", {
    name: t("monat_alle_abschliessen", { anzahl: "2" }),
  });
  await schliessen.click();
  const dialog = jonas.getByRole("dialog");
  const gesendet: string[] = [];
  jonas.on("request", (anfrage) => {
    if (anfrage.url().endsWith("/monat/abschliessen")) gesendet.push(anfrage.postData() ?? "");
  });
  await dialog
    .getByRole("button", { name: t("monat_alle_abschliessen", { anzahl: "2" }) })
    .dblclick();
  const bericht = jonas
    .getByRole("status")
    .filter({ hasText: t("monat_alle_ergebnis", { anzahl: "1", von: "2" }) });
  await expect(bericht).toBeFocused();
  await expect(bericht.getByRole("listitem")).toHaveText(
    `Lea Brandt: ${t("monat_fehler_bestaetigung")}`,
  );
  await expect(dialog).toHaveCount(0);
  // a double click closes each month once
  expect(gesendet).toHaveLength(2);
  await expect(zeile(jonas, "Sandra Kühn")).toContainText("Abgeschlossen");
  await expect(zeile(jonas, "Lea Brandt").last()).toContainText(t("monat_bestaetigung_veraltet"));

  await zeile(jonas, "Sandra Kühn").getByRole("link").click();
  await expect(jonas.getByRole("heading", { level: 1 })).toContainText("Sandra Kühn");
  await expect(jonas.getByTestId("pruefwert")).toHaveText(/^Nr\. \d+ · [0-9a-f]{64}$/);

  // an employee gets neither the way to the list nor the list
  const sandra = personen.Sandra?.page as Page;
  await sandra.goto("/monat?alle=true");
  await expect(sandra.getByRole("heading", { level: 1 })).toContainText("Sandra Kühn");
  await expect(sandra.getByRole("link", { name: t("monat_alle_titel") })).toHaveCount(0);
});

/** A list as the server answers it, with 50 people in every state */
const fuenfzig = (monat: string) => ({
  monat,
  vorbei: true,
  personen: Array.from({ length: 50 }, (_, i) => ({
    nutzerId: `p${i}`,
    name: `${["Sandra", "Maximilian", "Olena", "Yusuf"][i % 4]} ${["Kowalski", "Petersen-Hansen", "Brandt"][i % 3]} ${i + 1}`,
    bestaetigung:
      i % 5 === 1 ? null : { am: Date.parse(`${monat}-28T10:00:00Z`), gueltig: i % 5 !== 2 },
    abgeschlossenAm: i % 5 === 3 ? Date.parse(`${monat}-28T12:00:00Z`) : null,
    offeneTage: i % 10 === 1 ? [`${monat}-06`] : [],
    abschliessbarAb: null,
    verstoesse: i % 5 === 4 ? 2 : 0,
    hinweise: i % 10 === 4 ? 1 : 0,
    saldoMinuten: i % 10 === 6 ? null : (i - 25) * 17,
    gesammelt: i % 5 === 0,
  })),
});

test("50 people fit the phone, in light and dark, and closing stops when told to @phone", async ({
  page,
}) => {
  await betriebAnlegen(page);
  const monat = vormonat();
  await page.route("**/monat/uebersicht?**", (route) => route.fulfill({ json: fuenfzig(monat) }));
  const wartend: (() => void)[] = [];
  await page.route("**/monat/abschliessen", async (route) => {
    await new Promise<void>((weiter) => wartend.push(weiter));
    await route.fulfill({ status: 201, json: { mail: "gesendet" } });
  });
  await page.goto("/monat?alle=true");
  await expect(page.getByRole("row")).toHaveCount(51);
  for (const farben of ["light", "dark"] as const) {
    await thema(page, farben);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  const breite = await page.evaluate(() => [
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ...[...document.querySelectorAll("main .overflow-x-auto")].map(
      (e) => e.scrollWidth - e.clientWidth,
    ),
  ]);
  expect(Math.max(...breite)).toBeLessThanOrEqual(0);

  await page.getByText(t("monat_alle_unauffaellige", { anzahl: "10" })).click();
  // the bar with the button stays in reach at the end of the list
  await page.getByRole("row").last().scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: t("monat_alle_abschliessen", { anzahl: "10" }) }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: t("monat_alle_abschliessen", { anzahl: "10" }) })
    .click();
  await expect(dialog.getByRole("status")).toHaveText(
    t("monat_alle_fortschritt", { fertig: "0", von: "10" }),
  );
  await expect.poll(() => wartend.length).toBe(1);
  wartend[0]?.();
  await expect(dialog.getByRole("status")).toHaveText(
    t("monat_alle_fortschritt", { fertig: "1", von: "10" }),
  );
  await expect.poll(() => wartend.length).toBe(2);
  await dialog.getByRole("button", { name: t("monat_alle_anhalten") }).click();
  wartend[1]?.();
  await expect(page.getByText(t("monat_alle_ergebnis", { anzahl: "2", von: "10" }))).toBeVisible();
  expect(wartend).toHaveLength(2);
});
