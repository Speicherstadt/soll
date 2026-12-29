import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen, senden } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de", timezoneId: "Europe/Berlin" });
const de = messagesOf("de");
const t = (key: string) => de[key] ?? key;
const PZ = "/api/v1/projektzeit";
const TAG_MS = 24 * 60 * 60 * 1000;

/** Noon UTC two days ago: the same day in Berlin at any hour the test runs */
const vorgesternMittag = () => Math.floor((Date.now() - 2 * TAG_MS) / TAG_MS) * TAG_MS + TAG_MS / 2;

/** Two days ago: a booking with a note on the order, and two on internal time */
const mitNotizen = async (page: Page) => {
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  const projekt = await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Bad Elbhof",
  });
  const mittag = vorgesternMittag();
  const eintraege = [
    { projektId: projekt.projektId, notiz: "Vorwand montiert" },
    { projektId: null, notiz: "Vorrat gezählt" },
    { projektId: null, notiz: "Lager geräumt" },
  ];
  for (const [i, eintrag] of eintraege.entries()) {
    const beginn = mittag + i * 60 * 60_000;
    await senden(page, "POST", `${PZ}/buchungen`, {
      ...eintrag,
      taetigkeitId: "werkstatt",
      beginn,
      ende: beginn + 30 * 60_000,
    });
  }
  await page.goto("/");
};

const stoppuhr = (page: Page) => page.getByRole("region", { name: t("stoppuhr_titel") });
const formular = (page: Page) => stoppuhr(page).locator("form");
const vorschlaege = (page: Page) =>
  page.getByRole("listbox", { name: t("stoppuhr_notiz_vorschlaege") }).getByRole("option");
const laufende = async (page: Page) =>
  (await (await page.request.get(`${PZ}/stoppuhr`)).json()).laufend;

test("the start form proposes own notes, the chosen order's first, and fills the text only @phone", async ({
  page,
}) => {
  await mitNotizen(page);
  const auftrag = formular(page).getByLabel(t("stoppuhr_auftrag"));
  await auftrag.selectOption({ label: "Bad Elbhof" });
  const taetigkeit = formular(page).getByLabel(t("stoppuhr_taetigkeit"));
  await taetigkeit.selectOption({ label: t("taetigkeit_fahrt") });
  const notiz = formular(page).getByRole("combobox", { name: t("stoppuhr_notiz") });
  await notiz.pressSequentially("vor");
  await expect(vorschlaege(page)).toHaveText(["Vorwand montiert", "Vorrat gezählt"]);
  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }

  // Esc closes the list and leaves the text, the arrows open it again, Enter chooses
  await notiz.press("Escape");
  await expect(vorschlaege(page)).toHaveCount(0);
  await expect(notiz).toHaveValue("vor");
  await notiz.press("ArrowDown");
  await expect(vorschlaege(page).filter({ hasText: "Vorwand montiert" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await notiz.press("ArrowDown");
  await notiz.press("Enter");
  await expect(notiz).toHaveValue("Vorrat gezählt");
  await expect(auftrag.locator("option:checked")).toHaveText("Bad Elbhof");
  await expect(taetigkeit.locator("option:checked")).toHaveText(t("taetigkeit_fahrt"));
  expect(await laufende(page)).toBeNull();

  // Enter with nothing marked starts, as without proposals
  await notiz.fill("Vor Ort");
  await notiz.press("Enter");
  await expect.poll(async () => (await laufende(page))?.notiz).toBe("Vor Ort");
});

test("the running booking takes a proposal and saves it once @phone", async ({ page }) => {
  await mitNotizen(page);
  await formular(page)
    .getByRole("button", { name: t("stoppuhr_starten") })
    .click();
  const notiz = stoppuhr(page).getByLabel(t("stoppuhr_notiz_laufend"));
  const geschrieben: string[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() === "PATCH") geschrieben.push(String(anfrage.postData()));
  });
  await notiz.pressSequentially("lager");
  await vorschlaege(page).filter({ hasText: "Lager geräumt" }).click();
  await expect(notiz).toHaveValue("Lager geräumt");
  await expect.poll(async () => (await laufende(page))?.notiz).toBe("Lager geräumt");
  await stoppuhr(page)
    .getByRole("heading", { name: t("stoppuhr_titel") })
    .click();
  await expect(notiz).toHaveValue("Lager geräumt");
  expect(geschrieben).toHaveLength(1);
});

test("the dialog proposes above itself, and Esc closes the list before the dialog @phone", async ({
  page,
}) => {
  await mitNotizen(page);
  await stoppuhr(page)
    .getByRole("button", { name: t("buchung_nachtragen") })
    .click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  const notiz = dialog.getByLabel(t("stoppuhr_notiz"));
  await notiz.pressSequentially("lag");
  const vorschlag = vorschlaege(page).filter({ hasText: "Lager geräumt" });
  await expect(vorschlag).toBeVisible();
  await notiz.press("Escape");
  await expect(vorschlag).toBeHidden();
  await expect(dialog).toBeVisible();
  await notiz.press("ArrowDown");
  await vorschlag.click();
  await expect(notiz).toHaveValue("Lager geräumt");
  await expect(dialog).toBeVisible();
});

test("long notes stay in the width of the field, and the marked one in sight @phone", async ({
  page,
}) => {
  await mitNotizen(page);
  const beginn = Math.floor((Date.now() - 4 * TAG_MS) / TAG_MS) * TAG_MS + TAG_MS / 4;
  for (const nummer of [0, 1, 2, 3, 4]) {
    await senden(page, "POST", `${PZ}/buchungen`, {
      projektId: null,
      taetigkeitId: "werkstatt",
      beginn: beginn + nummer * 60 * 60_000,
      ende: beginn + nummer * 60 * 60_000 + 30 * 60_000,
      notiz: `Plan ${nummer} https://beispiel.example/${"bauabschnitt-".repeat(18)}`,
    });
  }
  await page.reload();
  const notiz = formular(page).getByRole("combobox", { name: t("stoppuhr_notiz") });
  await notiz.pressSequentially("plan");
  await expect(vorschlaege(page)).toHaveCount(5);
  const feld = await notiz.boundingBox();
  const liste = await page
    .getByRole("listbox", { name: t("stoppuhr_notiz_vorschlaege") })
    .boundingBox();
  expect(liste?.width).toBeLessThanOrEqual(feld?.width ?? 0);
  for (const nummer of [0, 1, 2, 3, 4]) {
    await notiz.press("ArrowDown");
    const markiert = vorschlaege(page).nth(nummer);
    await expect(markiert).toHaveAttribute("aria-selected", "true");
    await expect(markiert).toBeInViewport({ ratio: 0.9 });
  }
});

test("the arrows propose for what the field and the order say now, not for what was typed before", async ({
  page,
}) => {
  await mitNotizen(page);
  const notiz = formular(page).getByRole("combobox", { name: t("stoppuhr_notiz") });
  await notiz.fill("vor");
  await expect(vorschlaege(page)).toHaveText(["Vorrat gezählt", "Vorwand montiert"]);
  // the order chosen after the text: its notes come first
  // (selectOption alone would leave the focus in the note, a person does not)
  const auftrag = formular(page).getByLabel(t("stoppuhr_auftrag"));
  await auftrag.focus();
  await auftrag.selectOption({ label: "Bad Elbhof" });
  await notiz.press("ArrowDown");
  await expect(vorschlaege(page)).toHaveText(["Vorwand montiert", "Vorrat gezählt"]);
  await expect(vorschlaege(page).first()).toHaveAttribute("aria-selected", "true");
});

test("the field emptied by a start proposes nothing", async ({ page }) => {
  await mitNotizen(page);
  const notiz = formular(page).getByRole("combobox", { name: t("stoppuhr_notiz") });
  await notiz.fill("vor");
  await expect(vorschlaege(page)).toHaveCount(2);
  await notiz.press("Enter");
  await expect(notiz).toHaveValue("");
  await notiz.press("ArrowDown");
  await expect(notiz).toHaveAttribute("aria-expanded", "false");
  await expect(vorschlaege(page)).toHaveCount(0);
});

test("the stopwatch does not wait for the earlier notes", async ({ page }) => {
  await mitNotizen(page);
  let weiter = () => {};
  const warten = new Promise<void>((los) => {
    weiter = los;
  });
  await page.route(`**${PZ}/stoppuhr/notizen`, async (route) => {
    await warten;
    await route.continue();
  });
  await page.reload();
  await expect(formular(page).getByRole("button", { name: t("stoppuhr_starten") })).toBeVisible();
  await stoppuhr(page)
    .getByRole("button", { name: t("buchung_nachtragen") })
    .click();
  const notiz = page
    .getByRole("dialog", { name: t("buchung_titel_nachtragen") })
    .getByLabel(t("stoppuhr_notiz"));
  await notiz.fill("lag");
  weiter();
  await expect(vorschlaege(page)).toHaveText(["Lager geräumt"]);
  await expect(notiz).toHaveValue("lag");
});

test("the first arrow after a choice marks what goes on from the note chosen", async ({ page }) => {
  await mitNotizen(page);
  const beginn = Math.floor((Date.now() - 4 * TAG_MS) / TAG_MS) * TAG_MS + TAG_MS / 2;
  await senden(page, "POST", `${PZ}/buchungen`, {
    projektId: null,
    taetigkeitId: "werkstatt",
    beginn,
    ende: beginn + 30 * 60_000,
    notiz: "Lager",
  });
  await page.reload();
  const notiz = formular(page).getByRole("combobox", { name: t("stoppuhr_notiz") });
  await notiz.fill("lag");
  await vorschlaege(page).getByText("Lager", { exact: true }).click();
  await expect(notiz).toHaveValue("Lager");
  await notiz.press("ArrowDown");
  await expect(vorschlaege(page)).toHaveText(["Lager geräumt"]);
  await expect(vorschlaege(page).first()).toHaveAttribute("aria-selected", "true");
});

test("a note changes on a booking longer than a day without cutting its time", async ({ page }) => {
  await mitNotizen(page);
  // a stopwatch forgotten for 25 hours: nobody can enter one, so the answer of the day stretches it
  await page.route(
    (url) => url.pathname === `${PZ}/stoppuhr`,
    async (route) => {
      const antwort = await route.fetch();
      const stand = await antwort.json();
      const buchungen = stand.buchungen.map((b: { notiz: string; beginn: number }) =>
        b.notiz === "Lager geräumt" ? { ...b, ende: b.beginn + 25 * 60 * 60_000 } : b,
      );
      await route.fulfill({ response: antwort, json: { ...stand, buchungen } });
    },
  );
  const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    vorgesternMittag(),
  );
  await stoppuhr(page).getByLabel(t("stoppuhr_tag"), { exact: true }).fill(tag);
  const zeile = stoppuhr(page).getByRole("row", { name: /Lager geräumt/ });
  await zeile
    .getByRole("button", { name: new RegExp(t("buchung_aendern").split("{name}")[1] ?? "") })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_aendern") });
  await dialog.getByLabel(t("stoppuhr_notiz")).fill("Lager und Hof geräumt");
  const gesendet = page.waitForRequest((anfrage) => anfrage.method() === "PATCH");
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  const { beginn, ende } = (await gesendet).postDataJSON();
  expect(ende - beginn).toBe(25 * 60 * 60_000);
});
