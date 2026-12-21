import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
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
