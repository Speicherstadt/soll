import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, einladungAnnehmen, senden, zweiterBrowser } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

const PZ = "/api/v1/projektzeit";

const tagInBerlin = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(ms);
const gestern = () => tagInBerlin(Date.now() - 24 * 60 * 60 * 1000);

/** A Berlin wall time on a day in UTC milliseconds, with the offset that day has */
const inBerlin = (tag: string, uhrzeit: string) => {
  const versatz = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Berlin",
    timeZoneName: "longOffset",
  })
    .formatToParts(new Date(`${tag}T12:00:00Z`))
    .find((teil) => teil.type === "timeZoneName")
    ?.value.replace("GMT", "");
  return Date.parse(`${tag}T${uhrzeit}:00${versatz || "+00:00"}`);
};

/**
 * Weber Haustechnik: customer Elbhof with the order "Bad Elbhof", Montage at 85.00 € an hour and a
 * booking of it yesterday, 8:00–11:30: 210 min × 85.00 € / 60 = 297.50 € (docs/projektzeit.md)
 */
const baustelle = async (page: Page) => {
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof", nummer: "K-1001" });
  const projekt = await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Bad Elbhof",
  });
  const montage = await senden(page, "POST", `${PZ}/taetigkeiten`, { name: "Montage" });
  await senden(page, "POST", `${PZ}/saetze`, {
    taetigkeitId: montage.taetigkeitId,
    gueltigAb: "2020-01-01",
    centProStunde: 8_500,
  });
  await senden(page, "POST", `${PZ}/buchungen`, {
    projektId: projekt.projektId,
    taetigkeitId: montage.taetigkeitId,
    beginn: inBerlin(gestern(), "08:00"),
    ende: inBerlin(gestern(), "11:30"),
    notiz: "Vorwand gesetzt",
  });
};

const axeGruen = async (page: Page) => {
  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }
};

const herunterladen = async (page: Page, name: string) => {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name }).click(),
  ]);
  return { name: download.suggestedFilename(), inhalt: readFileSync(await download.path()) };
};

test("an order opens its bookings with amount, state and both exports @phone", async ({ page }) => {
  await baustelle(page);
  await page.goto("/projekte");
  await page.getByRole("link", { name: t("auftrag_buchungen", { name: "Bad Elbhof" }) }).click();
  await expect(page.getByRole("tab", { name: t("projekte_tab_auswertung") })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page).toHaveURL(/reiter=auswertung/);
  // on a phone the filters are folded, so the sums show first
  const von = page.getByLabel(t("nachweis_von"));
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await expect(von).toBeHidden();
    await page.getByText(t("auswertung_filter"), { exact: true }).click();
  }
  // yesterday may lie in the month before
  await von.fill(gestern());

  const summen = page.getByTestId("auswertung-summen");
  await expect(summen).toContainText("3:30");
  await expect(summen).toContainText(/297,50/);
  await expect(page.getByRole("heading", { name: "Elbhof · K-1001", exact: true })).toBeVisible();
  const tabelle = page.getByRole("table", {
    name: t("auswertung_buchungen_von", { name: "Bad Elbhof" }),
  });
  // the only order opens by itself
  await expect(tabelle).toContainText("Vorwand gesetzt");
  await expect(tabelle).toContainText("08:00–11:30");
  await expect(tabelle).toContainText(t("auswertung_stand_offen"));
  await expect(tabelle).toContainText(/297,50/);

  const csv = await herunterladen(page, t("auswertung_csv"));
  expect(csv.name).toMatch(/^projektzeit-\d{4}-\d{2}-\d{2}-bis-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(csv.inhalt.toString("utf8")).toContain(";210;Vorwand gesetzt;offen;85,00;297,50");

  await expect(page.getByText(t("auswertung_pdf_kunde"))).toBeVisible();
  await page.getByLabel(t("auswertung_kunde"), { exact: true }).selectOption({ label: "Elbhof" });
  const pdf = await herunterladen(page, t("auswertung_pdf"));
  expect(pdf.name).toMatch(/^stundenzettel-.*\.pdf$/);
  expect(pdf.inhalt.subarray(0, 5).toString("latin1")).toBe("%PDF-");

  // resetting drops the customer and the order and keeps the span
  await page.getByRole("button", { name: t("auswertung_zuruecksetzen") }).click();
  await expect(page.getByText(t("auswertung_pdf_kunde"))).toBeVisible();
  await expect(page).not.toHaveURL(/auftrag=/);
  await expect(summen).toContainText("3:30");

  await axeGruen(page);
});

test("sums per person only while the evaluation per person is on (BetrVG § 87)", async ({
  page,
}) => {
  await baustelle(page);
  const jePerson = page.getByRole("table", { name: t("auswertung_je_person") });

  await page.goto(`/projekte?reiter=auswertung&von=${gestern()}&bis=${gestern()}`);
  await expect(page.getByTestId("auswertung-summen")).toContainText("3:30");
  await expect(jePerson).toHaveCount(0);

  await senden(page, "PUT", `${PZ}/auslastung/einstellung`, { jePerson: true });
  await page.reload();
  const zeile = jePerson.getByRole("row", { name: /Jonas Weber/ });
  await expect(zeile).toContainText("3:30");
  await expect(zeile).toContainText("297,50");
});

/** The whole minutes of H:MM */
const minuten = (text: string) => {
  const [stunden = 0, rest = 0] = text.trim().split(":").map(Number);
  return stunden * 60 + rest;
};

const verlauf = (page: Page, titel: string) => page.getByRole("region", { name: t(titel) });

test("the bars per day and week add up to the hours, readable as a table @phone", async ({
  page,
}) => {
  await baustelle(page);
  await senden(page, "POST", `${PZ}/buchungen`, {
    projektId: null,
    taetigkeitId: "werkstatt",
    beginn: inBerlin(gestern(), "12:00"),
    ende: inBerlin(gestern(), "12:47"),
  });
  const vor = (tage: number) => tagInBerlin(Date.now() - tage * 24 * 60 * 60 * 1000);
  for (const [tage, titel, zeilen] of [
    [6, "auswertung_chart_je_tag", 6],
    [60, "auswertung_chart_je_woche", undefined],
  ] as const) {
    await page.goto(`/projekte?reiter=auswertung&von=${vor(tage)}&bis=${gestern()}`);
    const karte = verlauf(page, titel);
    await expect(karte.getByRole("img", { name: /4:17/ })).toBeVisible();
    await karte.getByText(t("auswertung_chart_tabelle")).click();
    const tabelle = karte.getByRole("table", { name: t(titel) });
    await expect(tabelle).toBeVisible();
    // the header, then a row per bar: days without a booking too
    if (zeilen) await expect(tabelle.getByRole("row")).toHaveCount(zeilen + 1);
    const werte = await tabelle.locator("tbody td:not(:first-child)").allTextContents();
    expect(werte.reduce((summe, wert) => summe + minuten(wert), 0)).toBe(4 * 60 + 17);
    const breite = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(breite[0]).toBeLessThanOrEqual(breite[1] ?? 0);
    await axeGruen(page);
  }
  // a bar names its parts under the pointer
  const bild = verlauf(page, "auswertung_chart_je_woche").getByRole("img");
  const kasten = await bild.locator(".u-over").boundingBox();
  await bild.locator(".u-over").hover({ position: { x: (kasten?.width ?? 0) - 6, y: 20 } });
  await expect(bild).toContainText("3:30");
  await expect(bild).toContainText("0:47");
  const legende = (key: string) => bild.locator(".u-series").filter({ hasText: t(key) });
  const [abrechenbar, intern] = await Promise.all(
    ["auslastung_abrechenbar", "auslastung_intern"].map((key) => legende(key).boundingBox()),
  );
  // the legend names them in the order of the table; on a phone they wrap
  const stelle = (kasten: typeof intern) => (kasten?.y ?? 0) * 10_000 + (kasten?.x ?? 0);
  expect(stelle(abrechenbar)).toBeLessThan(stelle(intern));
  const summen = await page.getByTestId("auswertung-summen").boundingBox();
  const karte = await verlauf(page, "auswertung_chart_je_woche").boundingBox();
  expect((summen?.y ?? 0) + (summen?.height ?? 0)).toBeLessThanOrEqual(karte?.y ?? 0);
});

test("the owner sees no course of others' bookings without the evaluation per person (BetrVG § 87)", async ({
  page,
  browser,
}, info) => {
  await baustelle(page);
  const sandra = await zweiterBrowser(browser, info);
  const nutzerId = await einladungAnnehmen(page, sandra, "Sandra Kühn");
  await senden(page, "POST", `${PZ}/buchungen`, {
    nutzerId,
    projektId: null,
    taetigkeitId: "fahrt",
    beginn: inBerlin(gestern(), "12:00"),
    ende: inBerlin(gestern(), "13:00"),
  });
  const adresse = `/projekte?reiter=auswertung&von=${gestern()}&bis=${gestern()}`;
  const karte = (seite: Page) => verlauf(seite, "auswertung_chart_je_tag");

  await page.goto(adresse);
  await expect(page.getByTestId("auswertung-summen")).toContainText("4:30");
  await expect(karte(page)).toHaveCount(0);
  // Sandra sees the course of her own
  await sandra.goto(adresse);
  await expect(karte(sandra).getByRole("img", { name: /1:00/ })).toBeVisible();

  await senden(page, "PUT", `${PZ}/auslastung/einstellung`, { jePerson: true });
  await page.reload();
  await expect(karte(page).getByRole("img", { name: /4:30/ })).toBeVisible();
});
