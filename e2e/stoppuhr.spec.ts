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

/** Yesterday in Berlin as YYYY-MM-DD: a day whose hours all lie in the past */
const gestern = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    Date.now() - 24 * 60 * 60 * 1000,
  );

/** Weber Haustechnik with the order "Bad Elbhof" (40 hours) and the activity Montage */
const werkstatt = async (page: Page) => {
  await betriebAnlegen(page);
  const kunde = await senden(page, "POST", `${PZ}/kunden`, { name: "Elbhof" });
  await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: kunde.kundeId,
    name: "Bad Elbhof",
    budgetMinuten: 2_400,
  });
  await senden(page, "POST", `${PZ}/taetigkeiten`, { name: "Montage" });
};

const stoppuhr = (page: Page) => page.getByRole("region", { name: t("stoppuhr_titel") });
const montage = `Bad Elbhof · Montage`;
const fahrt = `${t("stoppuhr_ohne_auftrag")} · ${t("taetigkeit_fahrt")}`;

test("books by hand, sees the hint, starts, switches in one tap and stops @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();
  // nothing runs, so there is nothing to stop, not even greyed out (#142)
  const stoppen = bereich.getByRole("button", { name: t("stoppuhr_stoppen") });
  await expect(stoppen).toHaveCount(0);

  // a booking by hand on yesterday, which has no stamp: more project time than working time
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  await expect(bereich.getByText(t("stoppuhr_leer"))).toBeVisible();
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await dialog.getByLabel(t("buchung_beginn")).fill("08:00");
  await dialog.getByLabel(t("buchung_ende")).fill("09:00");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByLabel(t("stoppuhr_notiz")).fill("Vorwand");
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  const zeile = bereich.getByRole("row", { name: /Bad Elbhof/ });
  await expect(zeile).toContainText("08:00–09:00");
  await expect(zeile).toContainText("1:00");
  await expect(zeile).toContainText("Vorwand");
  await expect(bereich.getByRole("status")).toContainText(t("stoppuhr_hinweis_titel"));
  await expect(bereich.getByRole("status")).toContainText(
    t("stoppuhr_hinweis_text", { gebucht: "1:00", gestempelt: "0:00", ueber: "1:00" }),
  );

  // changed until it is billed
  await zeile.getByRole("button", { name: t("buchung_aendern", { name: montage }) }).click();
  const aendern = page.getByRole("dialog", { name: t("buchung_titel_aendern") });
  await aendern.getByLabel(t("buchung_ende")).fill("10:00");
  await aendern.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(zeile).toContainText("2:00");

  // the form proposes what was booked last: one tap resumes it
  const neu = bereich.getByRole("form", { name: t("stoppuhr_neu") });
  const auftrag = neu.getByLabel(t("stoppuhr_auftrag"));
  const taetigkeit = neu.getByLabel(t("stoppuhr_taetigkeit"));
  await expect(auftrag.locator(`optgroup[label="${t("stoppuhr_zuletzt")}"] option`)).toHaveText([
    "Bad Elbhof",
  ]);
  await expect(auftrag.locator("option:checked")).toHaveText("Bad Elbhof");
  await expect(taetigkeit.locator("option:checked")).toHaveText("Montage");
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  await expect(bereich.getByText(montage, { exact: true }).first()).toBeVisible();

  // anything else from the selects, then the form proposes switching back
  await auftrag.selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await taetigkeit.selectOption({ label: t("taetigkeit_fahrt") });
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect(bereich.getByText(fahrt, { exact: true }).first()).toBeVisible();
  await expect(auftrag.locator("option:checked")).toHaveText("Bad Elbhof");
  await expect(taetigkeit.locator("option:checked")).toHaveText("Montage");
  // choosing an order booked last picks the activity booked last on it
  await auftrag.selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await auftrag.selectOption({ label: "Bad Elbhof" });
  await expect(taetigkeit.locator("option:checked")).toHaveText("Montage");
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect(bereich.getByText(montage, { exact: true }).first()).toBeVisible();

  // the button goes with its own press and hands the focus to the next start
  await expect(stoppen).not.toHaveAttribute("aria-disabled", "true");
  await stoppen.focus();
  await page.keyboard.press("Enter");
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();
  await expect(stoppen).toHaveCount(0);
  await expect(neu.getByRole("button", { name: t("stoppuhr_starten") })).toBeFocused();

  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }

  // the bookings feed the order's budget: the two hours by hand, and what the stopwatch booked on it
  // just now, a minute where the clock turned meanwhile
  const { buchungen } = (await (await page.request.get(`${PZ}/stoppuhr`)).json()) as {
    buchungen: { projektId: string | null; minuten: number }[];
  };
  const gestoppt = buchungen
    .filter((buchung) => buchung.projektId !== null)
    .reduce((summe, buchung) => summe + buchung.minuten, 0);
  const verbraucht = `2:${String(gestoppt).padStart(2, "0")}`;
  await page.goto("/projekte");
  await expect(page.getByRole("row", { name: /Bad Elbhof/ })).toContainText(
    t("budget_verbraucht", { verbraucht, budget: "40:00" }),
  );
});

/** The running booking as the server has it, without asking the page */
const laufende = async (page: Page) => {
  const antwort = await page.request.get(`${PZ}/stoppuhr`);
  const { laufend } = (await antwort.json()) as {
    laufend: { buchungId: string; notiz: string } | null;
  };
  return laufend;
};

/** The order "Bad Elbhof" with Montage chosen in the form, so a start is one tap on the button */
const bereitMachen = async (page: Page) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();
  const neu = bereich.getByRole("form", { name: t("stoppuhr_neu") });
  await neu.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await neu.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  return { bereich, neu };
};

test("starts and switches with a note, a tap without one stays a tap @phone", async ({ page }) => {
  const { bereich, neu } = await bereitMachen(page);
  const anfragen: { methode: string; url: string; body: Record<string, unknown> }[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() !== "GET" && anfrage.url().includes(PZ))
      anfragen.push({
        methode: anfrage.method(),
        url: new URL(anfrage.url()).pathname,
        body: anfrage.postDataJSON(),
      });
  });
  const karte = bereich.getByTestId("stoppuhr-karte");
  const hoeheRuhe = (await karte.boundingBox())?.height;
  // where the time stands in the card, whatever is scrolled
  const zeitStelle = async () => {
    const zeit = await bereich.getByTestId("stoppuhr-zeit").boundingBox();
    const rahmen = await karte.boundingBox();
    return [(zeit?.x ?? 0) - (rahmen?.x ?? 0), (zeit?.y ?? 0) - (rahmen?.y ?? 0)];
  };
  const stelleRuhe = await zeitStelle();
  const notizLaufend = bereich.getByLabel(t("stoppuhr_notiz_laufend"));
  const notizStart = neu.getByLabel(t("stoppuhr_notiz"), { exact: true });

  // without a note one tap starts, and nothing but the start is sent, without a note
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  await expect(notizLaufend).toHaveValue("");
  expect(anfragen.map((a) => [a.methode, a.url, Object.keys(a.body)])).toEqual([
    ["POST", `${PZ}/stoppuhr/start`, ["projektId", "taetigkeitId"]],
  ]);
  // the card keeps its height from idle to running
  expect((await karte.boundingBox())?.height).toBe(hoeheRuhe);
  expect(await zeitStelle()).toEqual(stelleRuhe);

  // a switch with a note puts it on the new booking and empties the field of the form
  await neu.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await neu.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: t("taetigkeit_fahrt") });
  await notizStart.fill("Material holen");
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect(bereich.getByText(fahrt, { exact: true }).first()).toBeVisible();
  await expect(notizLaufend).toHaveValue("Material holen");
  await expect(notizStart).toHaveValue("");
  expect(anfragen.at(-1)?.body).toMatchObject({ notiz: "Material holen" });
  expect((await laufende(page))?.notiz).toBe("Material holen");

  // the same choice again with a note starts nothing new: the note goes on the running booking
  const vorher = await laufende(page);
  await neu.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: t("stoppuhr_ohne_auftrag") });
  await neu.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: t("taetigkeit_fahrt") });
  await notizStart.fill("Material und Werkzeug");
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect(notizLaufend).toHaveValue("Material und Werkzeug");
  await expect(notizStart).toHaveValue("");
  // its minutes go on while the test runs
  expect(await laufende(page)).toEqual({
    ...vorher,
    notiz: "Material und Werkzeug",
    minuten: expect.any(Number),
  });
});

test("changes the note of the running booking on Heute without a dialog @phone", async ({
  page,
}) => {
  const { bereich, neu } = await bereitMachen(page);
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  const notiz = bereich.getByLabel(t("stoppuhr_notiz_laufend"));
  const karte = bereich.getByTestId("stoppuhr-karte");
  const hoehe = (await karte.boundingBox())?.height;
  const geschrieben: string[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() === "PATCH") geschrieben.push(String(anfrage.postData()));
  });

  // Enter saves, and leaving the field after it does not send the same note a second time
  await notiz.fill("Vorwand");
  await notiz.press("Enter");
  await expect.poll(async () => (await laufende(page))?.notiz).toBe("Vorwand");
  await bereich.getByRole("heading", { name: t("stoppuhr_titel") }).click();
  await expect.poll(() => geschrieben.length).toBe(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // leaving the field saves too; a long note is cut off in the card, not wrapped
  const lang = "Vorwand im Bad oben links montieren, danach Armaturen anschließen "
    .repeat(6)
    .trim();
  await notiz.fill(lang);
  await bereich.getByRole("heading", { name: t("stoppuhr_titel") }).click();
  await expect.poll(async () => (await laufende(page))?.notiz).toBe(lang);
  expect((await karte.boundingBox())?.height).toBe(hoehe);

  // after a reload it is still there
  await page.reload();
  await expect(bereich.getByLabel(t("stoppuhr_notiz_laufend"))).toHaveValue(lang);
});

test("a press on Stoppen right after editing the note still stops, while the note is written slowly", async ({
  page,
}) => {
  const { bereich, neu } = await bereitMachen(page);
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  // the write of the note takes 300 ms, as on a mobile connection
  await page.route(`**${PZ}/buchungen/*`, async (route) => {
    await new Promise((fertig) => setTimeout(fertig, 300));
    await route.continue();
  });
  await bereich.getByLabel(t("stoppuhr_notiz_laufend")).fill("Vorwand");
  // a real press lasts about 100 ms: the mouse goes down (the field loses focus and saves), up again
  await bereich.getByRole("button", { name: t("stoppuhr_stoppen") }).hover();
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeHidden({ timeout: 3_000 });
});

test("blanks around a note are cut off, and the same note is not sent twice", async ({ page }) => {
  const { bereich, neu } = await bereitMachen(page);
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  const geschrieben: string[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() === "PATCH") geschrieben.push(String(anfrage.postData()));
  });
  const notiz = bereich.getByLabel(t("stoppuhr_notiz_laufend"));
  // the day has loaded again after the first save before the same note is entered once more
  const neuGeladen = page.waitForResponse(
    (antwort) =>
      antwort.request().method() === "GET" && new URL(antwort.url()).pathname === `${PZ}/stoppuhr`,
  );
  await notiz.fill("  Vorwand  ");
  await notiz.press("Enter");
  await neuGeladen;
  await expect.poll(async () => (await laufende(page))?.notiz).toBe("Vorwand");
  await expect(notiz).toHaveValue("Vorwand");
  await notiz.fill("Vorwand   ");
  await notiz.press("Enter");
  await expect(notiz).toHaveValue("Vorwand");
  expect(geschrieben).toEqual([JSON.stringify({ notiz: "Vorwand" })]);
});

test("a blank note in the form neither starts with a note nor clears the running one", async ({
  page,
}) => {
  const { bereich, neu } = await bereitMachen(page);
  const gesendet: string[][] = [];
  page.on("request", (anfrage) => {
    if (anfrage.method() !== "GET" && anfrage.url().includes(PZ))
      gesendet.push(Object.keys(anfrage.postDataJSON()));
  });
  const notizStart = neu.getByLabel(t("stoppuhr_notiz"), { exact: true });
  await notizStart.fill("   ");
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  expect(gesendet).toEqual([["projektId", "taetigkeitId"]]);

  // the same choice with a blank note changes nothing on the running booking
  const notiz = bereich.getByLabel(t("stoppuhr_notiz_laufend"));
  await notiz.fill("Alt");
  await notiz.press("Enter");
  await expect.poll(async () => (await laufende(page))?.notiz).toBe("Alt");
  await neu.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await neu.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await notizStart.fill("   ");
  const bisher = gesendet.length;
  await neu.getByRole("button", { name: t("stoppuhr_wechseln") }).click();
  await expect.poll(() => gesendet.length).toBe(bisher + 1);
  expect(gesendet.slice(bisher)).toEqual([["projektId", "taetigkeitId"]]);
  expect((await laufende(page))?.notiz).toBe("Alt");
});

test("a refused note shows the notice and the saved note again", async ({ page }) => {
  const { bereich, neu } = await bereitMachen(page);
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  await page.route(`**${PZ}/buchungen/*`, (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ fehler: "abgerechnet" }),
    }),
  );
  const notiz = bereich.getByLabel(t("stoppuhr_notiz_laufend"));
  await notiz.fill("Vorwand");
  await notiz.press("Enter");
  await expect(bereich.getByRole("alert")).toBeVisible();
  await expect(notiz).toHaveValue("");
});

test("the note of the running booking follows a change made in the dialog", async ({ page }) => {
  const { bereich, neu } = await bereitMachen(page);
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  await bereich
    .getByRole("row", { name: /Bad Elbhof/ })
    .getByRole("button")
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(t("stoppuhr_notiz"), { exact: true }).fill("Aus dem Dialog");
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(bereich.getByLabel(t("stoppuhr_notiz_laufend"))).toHaveValue("Aus dem Dialog");
});

test("the clock's one-second timer is cleared when Heute is left", async ({ page }) => {
  await page.addInitScript(() => {
    const lebend = new Set<number>();
    const setzen = window.setInterval.bind(window);
    const loeschen = window.clearInterval.bind(window);
    window.setInterval = ((funktion: TimerHandler, ms?: number, ...rest: unknown[]) => {
      const nummer = setzen(funktion, ms, ...rest);
      if (ms === 1_000) lebend.add(nummer);
      return nummer;
    }) as typeof window.setInterval;
    window.clearInterval = ((nummer?: number) => {
      if (nummer !== undefined) lebend.delete(nummer);
      loeschen(nummer);
    }) as typeof window.clearInterval;
    Object.assign(window, { sekundenTakte: () => lebend.size });
  });
  const { bereich } = await bereitMachen(page);
  const takte = () =>
    page.evaluate(() => (window as unknown as { sekundenTakte: () => number }).sekundenTakte());
  expect(await takte()).toBe(1);
  // leave Heute without a reload, so the page unmounts and its timers have to go
  await page.evaluate(() => {
    history.pushState({}, "", "/zeiten");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(bereich).toHaveCount(0);
  expect(await takte()).toBe(0);
});

test("the running clock counts seconds and the dot pulses @phone", async ({ page }) => {
  const { bereich, neu } = await bereitMachen(page);
  const zeit = bereich.getByTestId("stoppuhr-zeit");
  await expect(zeit).toHaveText("0:00:00");
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  await expect(zeit).toHaveText(/^0:0[01]:\d{2}$/);
  const erste = await zeit.textContent();
  // within a few seconds the seconds have moved on; what is booked stays whole minutes
  await expect(zeit).not.toHaveText(erste ?? "", { timeout: 5_000 });
  await expect(bereich.getByTestId("stoppuhr-punkt")).toHaveCSS("animation-name", "pulse");
  await bereich.getByRole("button", { name: t("stoppuhr_stoppen") }).click();
  await expect(zeit).toHaveText("0:00:00");
});

test("with reduced motion the dot stands still and the seconds still count @phone", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { bereich, neu } = await bereitMachen(page);
  await neu.getByRole("button", { name: t("stoppuhr_starten") }).click();
  await expect(bereich.getByTestId("stoppuhr-laufend")).toBeVisible();
  const zeit = bereich.getByTestId("stoppuhr-zeit");
  await expect(zeit).toHaveText(/^0:0[01]:\d{2}$/);
  const erste = await zeit.textContent();
  await expect(zeit).not.toHaveText(erste ?? "", { timeout: 5_000 });
  await expect(bereich.getByTestId("stoppuhr-punkt")).toHaveCSS("animation-name", "none");
});

test("a booking added right after choosing another day lands on that day", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();
  // the answer for the day chosen is held: the click comes while it still loads, as on a slow network
  let freigeben = () => {};
  const frei = new Promise<void>((resolve) => {
    freigeben = resolve;
  });
  const tag = gestern();
  await page.route(
    (url) => url.pathname === `${PZ}/stoppuhr` && url.searchParams.get("tag") === tag,
    async (route) => {
      await frei;
      await route.continue();
    },
    { times: 1 },
  );
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(tag);
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  freigeben();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await dialog.getByLabel(t("buchung_beginn")).fill("08:00");
  await dialog.getByLabel(t("buchung_ende")).fill("09:00");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(bereich.getByRole("row", { name: /Bad Elbhof/ })).toContainText("08:00–09:00");
});

test("adding a booking waits for the stopwatch's first load, then opens the dialog", async ({
  page,
}) => {
  await werkstatt(page);
  let freigeben = () => {};
  const frei = new Promise<void>((resolve) => {
    freigeben = resolve;
  });
  await page.route(`**${PZ}/stoppuhr`, async (route) => {
    await frei;
    await route.continue();
  });
  await page.goto("/");
  const knopf = stoppuhr(page).getByRole("button", { name: t("buchung_nachtragen") });
  await expect(knopf).toBeDisabled();
  freigeben();
  await knopf.click();
  await expect(page.getByRole("dialog", { name: t("buchung_titel_nachtragen") })).toBeVisible();
});

test("a booking added right after clearing the day lands on today", async ({ page }) => {
  await page.clock.install();
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  const feld = bereich.getByLabel(t("stoppuhr_tag"), { exact: true });
  await feld.fill(gestern());
  await expect(bereich.getByText(t("stoppuhr_leer"))).toBeVisible();
  // past the cache's five minutes today's answer has gone and loads again; it is held meanwhile
  await page.clock.fastForward("06:00");
  let freigeben = () => {};
  const frei = new Promise<void>((resolve) => {
    freigeben = resolve;
  });
  await page.route(
    (url) => url.pathname === `${PZ}/stoppuhr` && !url.searchParams.has("tag"),
    async (route) => {
      await frei;
      await route.continue();
    },
    { times: 1 },
  );
  await feld.fill("");
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  freigeben();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  const heute = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(
    await page.evaluate(() => Date.now()),
  );
  await expect(dialog.getByLabel(t("buchung_datum"))).toHaveValue(heute);
});

test("Heute shows only the stopwatch without working time @phone", async ({ page }) => {
  await betriebAnlegen(page, {
    beschaeftigte: false,
    schichten: false,
    kunden: true,
    stempelort: false,
  });
  await page.goto("/");
  await expect(stoppuhr(page)).toBeVisible();
  await expect(page.getByRole("button", { name: t("stempeln_kommen") })).toHaveCount(0);
});

test("adds bookings with a duration from the proposed begin and changes one by its duration @phone", async ({
  page,
}) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  await expect(bereich.getByText(t("stoppuhr_leer"))).toBeVisible();
  const nachtragen = async () => {
    await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
    return page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  };

  // a day without bookings proposes no begin; begin plus duration is the booking begin plus end makes
  let dialog = await nachtragen();
  await expect(dialog.getByLabel(t("buchung_beginn"))).toHaveValue("");
  await dialog.getByLabel(t("buchung_beginn")).fill("08:00");
  await dialog.getByLabel(t("buchung_dauer")).fill("1");
  await expect(dialog.getByLabel(t("buchung_ende"))).toHaveValue("09:00");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(bereich.getByRole("row", { name: /Bad Elbhof/ })).toContainText("08:00–09:00");

  // the next one begins where the last one ended; a fraction of an hour counts whole minutes
  dialog = await nachtragen();
  await expect(dialog.getByLabel(t("buchung_beginn"))).toHaveValue("09:00");
  await dialog.getByLabel(t("buchung_dauer")).fill("1,5");
  await expect(dialog.getByLabel(t("buchung_ende"))).toHaveValue("10:30");
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: t("taetigkeit_fahrt") });
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  const fahrtZeile = bereich.getByRole("row", { name: new RegExp(t("taetigkeit_fahrt")) });
  await expect(fahrtZeile).toContainText("09:00–10:30");
  await expect(fahrtZeile).toContainText("1:30");

  // a duration it cannot read is refused at the field; an overlap still names its reason
  dialog = await nachtragen();
  const dauer = dialog.getByLabel(t("buchung_dauer"));
  await expect(dauer).toHaveAccessibleDescription(t("buchung_dauer_hinweis"));
  await dauer.fill("2 Stunden");
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dauer).toHaveAttribute("aria-invalid", "true");
  await expect(dauer).toBeFocused();
  // the error takes the hint's place, which says the same in short
  await expect(dauer).toHaveAccessibleDescription(t("buchung_fehler_dauer"));
  await dialog.getByLabel(t("buchung_beginn")).fill("08:30");
  await dauer.fill("1");
  await expect(dauer).not.toHaveAttribute("aria-invalid", "true");
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog.getByText(t("buchung_fehler_ueberschneidung"))).toBeVisible();

  // an end past midnight is named as the next day, in a live region that is there before it speaks
  const ansage = dialog.locator('p[aria-live="polite"]');
  await expect(ansage).toHaveText("");
  await expect(ansage).not.toHaveCSS("display", "none");
  await dialog.getByLabel(t("buchung_beginn")).fill("23:00");
  await dauer.fill("2");
  await expect(dialog.getByLabel(t("buchung_ende"))).toHaveValue("01:00");
  await expect(ansage).toHaveText(t("buchung_naechster_tag"));
  // an end typed by hand counts again and clears the duration
  await dialog.getByLabel(t("buchung_ende")).fill("23:30");
  await expect(dauer).toHaveValue("");
  await expect(dialog.getByText(t("buchung_naechster_tag"))).toBeHidden();
  await dialog.getByRole("button", { name: t("abbrechen") }).click();
  await expect(dialog).toBeHidden();

  // a booking is changed by its duration too
  await fahrtZeile.getByRole("button", { name: t("buchung_aendern", { name: fahrt }) }).click();
  const aendern = page.getByRole("dialog", { name: t("buchung_titel_aendern") });
  await expect(aendern.getByLabel(t("buchung_dauer"))).toHaveAttribute("placeholder", "1:30");
  await aendern.getByLabel(t("buchung_dauer")).fill("2:15");
  await expect(aendern.getByLabel(t("buchung_ende"))).toHaveValue("11:15");
  await aendern.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(aendern).toBeHidden();
  await expect(fahrtZeile).toContainText("09:00–11:15");
  await expect(fahrtZeile).toContainText("2:15");

  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }
});

test("names an end typed before the begin as the next day @phone", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  await bereich.getByRole("button", { name: t("buchung_nachtragen") }).click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await dialog.getByLabel(t("buchung_beginn")).fill("22:00");
  await dialog.getByLabel(t("buchung_ende")).fill("01:00");
  await expect(dialog.getByText(t("buchung_naechster_tag"))).toBeVisible();
  await dialog.getByLabel(t("buchung_ende")).fill("23:00");
  await expect(dialog.getByText(t("buchung_naechster_tag"))).toBeHidden();
});

/** Yesterday's shift stamped by the owner for themselves: 8:00 to 12:00 and 12:30 to 15:15 */
const gesternGestempelt = async (page: Page) => {
  // the offset Berlin has on that day, in winter or summer time
  const um = (zeit: string) =>
    ["+01:00", "+02:00"]
      .map((zone) => Date.parse(`${gestern()}T${zeit}:00${zone}`))
      .find(
        (ms) =>
          new Intl.DateTimeFormat("de", { timeZone: "Europe/Berlin", timeStyle: "short" }).format(
            ms,
          ) === zeit,
      );
  for (const [art, zeit] of [
    ["kommen", "08:00"],
    ["pause_beginn", "12:00"],
    ["pause_ende", "12:30"],
    ["gehen", "15:15"],
  ] as const)
    await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen/nachtrag", {
      art,
      zeitpunkt: um(zeit),
      grund: "Handy war leer",
    });
};

test("shows stamped time without a booking and books it from the row @phone", async ({ page }) => {
  await werkstatt(page);
  await gesternGestempelt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  const luecken = bereich.getByRole("row", { name: new RegExp(t("luecke_nicht_gebucht")) });
  await expect(luecken).toHaveCount(2);
  await expect(luecken.nth(0)).toContainText("08:00–12:00");
  await expect(luecken.nth(0)).toContainText("4:00");
  await expect(luecken.nth(1)).toContainText("12:30–15:15");
  await expect(luecken.nth(1)).toContainText("2:45");
  await expect(bereich.getByText(t("stoppuhr_leer"))).toHaveCount(0);

  const buchen = (zeit: string) =>
    bereich.getByRole("button", { name: t("luecke_buchen_name", { zeit }), exact: true });
  const knopf = buchen("08:00–12:00");
  if ((page.viewportSize()?.width ?? 0) < 768)
    expect((await knopf.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await knopf.click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await expect(dialog.getByLabel(t("buchung_datum"))).toHaveValue(gestern());
  await expect(dialog.getByLabel(t("buchung_beginn"))).toHaveValue("08:00");
  await expect(dialog.getByLabel(t("buchung_ende"))).toHaveValue("12:00");

  // a part of the gap booked leaves the rest
  await dialog.getByLabel(t("buchung_ende")).fill("10:15");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(luecken.nth(0)).toContainText("10:15–12:00");
  // bookings and gaps fit the screen: the table does not scroll sideways
  const rahmen = bereich.getByRole("table").locator("..");
  expect(await rahmen.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }

  // booked as proposed, the gap is gone
  await buchen("10:15–12:00").click();
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(luecken).toHaveCount(1);
  await expect(luecken).toContainText("12:30–15:15");
});

test("a stamp on Heute loads the stopwatch's day again, so its gaps follow", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  await expect(stoppuhr(page).getByText(t("stoppuhr_leer"))).toBeVisible();
  const geladen = page.waitForResponse(
    (antwort) =>
      antwort.request().method() === "GET" && new URL(antwort.url()).pathname === `${PZ}/stoppuhr`,
    { timeout: 10_000 },
  );
  await page.getByRole("button", { name: t("stempeln_kommen"), exact: true }).click();
  expect((await geladen).ok()).toBe(true);
});

test("bookings and gaps stand in one list in time order", async ({ page }) => {
  await werkstatt(page);
  await gesternGestempelt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await bereich.getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  await bereich
    .getByRole("button", { name: t("luecke_buchen_name", { zeit: "08:00–12:00" }), exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: t("buchung_titel_nachtragen") });
  await dialog.getByLabel(t("buchung_beginn")).fill("10:00");
  await dialog.getByLabel(t("buchung_ende")).fill("11:00");
  await dialog.getByLabel(t("stoppuhr_auftrag")).selectOption({ label: "Bad Elbhof" });
  await dialog.getByLabel(t("stoppuhr_taetigkeit")).selectOption({ label: "Montage" });
  await dialog.getByRole("button", { name: t("buchung_speichern") }).click();
  await expect(dialog).toBeHidden();
  await expect(bereich.getByRole("table").locator("tbody tr td:first-child")).toHaveText([
    "08:00–10:00",
    "10:00–11:00",
    "11:00–12:00",
    "12:30–15:15",
  ]);
});

test("takes a double tap on Starten as one and keeps the order @phone", async ({ page }) => {
  await werkstatt(page);
  // two orders booked before: the form would offer to switch to the other one
  const { projekte } = await (await page.request.get(`${PZ}/projekte`)).json();
  const { taetigkeiten } = await (await page.request.get(`${PZ}/taetigkeiten`)).json();
  const taetigkeitId = taetigkeiten.find(
    (x: { name: string }) => x.name === "Montage",
  ).taetigkeitId;
  const zweites = await senden(page, "POST", `${PZ}/projekte`, {
    kundeId: projekte[0].kundeId,
    name: "Küche Alster",
  });
  for (const projektId of [projekte[0].projektId, zweites.projektId])
    await senden(page, "POST", `${PZ}/stoppuhr/start`, { projektId, taetigkeitId });
  await senden(page, "POST", `${PZ}/stoppuhr/stopp`, {});
  const starts: string[] = [];
  page.on("request", (anfrage) => {
    if (anfrage.url().endsWith("/stoppuhr/start")) starts.push(anfrage.postData() ?? "");
  });
  await page.goto("/");
  const bereich = stoppuhr(page);
  const knopf = bereich.getByRole("button", { name: t("stoppuhr_starten"), exact: true });
  await knopf.scrollIntoViewIfNeeded();
  const feld = await knopf.boundingBox();
  if (!feld) throw new Error("no button to tap");
  const [x, y] = [feld.x + feld.width / 2, feld.y + feld.height / 2];
  await page.mouse.click(x, y);
  const wechseln = bereich.getByRole("button", { name: t("stoppuhr_wechseln"), exact: true });
  await expect(wechseln).toHaveAttribute("aria-disabled", "true");
  await page.mouse.click(x, y);
  await expect(wechseln).not.toHaveAttribute("aria-disabled", "true");
  expect(starts).toHaveLength(1);
});

test("a day that does not load says so and leaves the way back @phone", async ({ page }) => {
  await werkstatt(page);
  await page.goto("/");
  const bereich = stoppuhr(page);
  await expect(bereich.getByText(t("stoppuhr_steht"))).toBeVisible();
  await page.route(`**${PZ}/stoppuhr?tag=*`, (route) => route.abort());
  const datum = bereich.getByLabel(t("stoppuhr_tag"), { exact: true });
  const heute = await datum.inputValue();
  await datum.fill(gestern());
  // the date asked for with the notice, and no bookings or "nothing booked" of any other day
  await expect(bereich.getByRole("alert")).toHaveText(t("laden_fehler"));
  await expect(datum).toHaveValue(gestern());
  await expect(bereich.getByText(t("stoppuhr_leer"))).toHaveCount(0);
  await expect(bereich.getByRole("button", { name: t("stoppuhr_starten") })).toBeVisible();
  await datum.fill(heute);
  await expect(bereich.getByText(t("stoppuhr_leer"))).toBeVisible();
  await expect(bereich.getByRole("alert")).toHaveCount(0);
});

test("another day shows what runs now, switched on another device @phone", async ({ page }) => {
  await werkstatt(page);
  const starten = (taetigkeitId: string) =>
    senden(page, "POST", `${PZ}/stoppuhr/start`, { projektId: null, taetigkeitId });
  await starten("fahrt");
  await page.goto("/");
  const karte = page.getByTestId("stoppuhr-karte");
  await expect(karte).toContainText(t("taetigkeit_fahrt"));
  await starten("lager");
  await stoppuhr(page).getByLabel(t("stoppuhr_tag"), { exact: true }).fill(gestern());
  await expect(stoppuhr(page).getByText(t("stoppuhr_leer"))).toBeVisible();
  await expect(karte).toContainText(t("taetigkeit_lager"));
});
