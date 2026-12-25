import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { betriebAnlegen } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { thema } from "./thema.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

/** A program with the token: no cookie is needed, the Bearer header decides (S-607) */
const mitToken = (page: Page, token: string) => ({
  betrieb: () =>
    page.request.get("/api/v1/betrieb", { headers: { authorization: `Bearer ${token}` } }),
  mcp: (body: unknown) =>
    page.request.post("/mcp", {
      data: body,
      headers: {
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${token}`,
        "mcp-protocol-version": "2026-07-28",
        "mcp-method": "tools/call",
        "mcp-name": "betrieb_lesen",
      },
    }),
});

test("a person creates a token, a program uses it, she revokes it @phone", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_konto") }).click();
  await expect(page.getByRole("heading", { level: 2, name: t("zugaenge_titel") })).toBeVisible();
  await expect(page.getByText(t("zugaenge_leer"))).toBeVisible();

  await page.getByLabel(t("zugang_name"), { exact: true }).fill("Tabelle");
  await page
    .getByLabel(t("zugang_gueltigkeit"))
    .selectOption({ label: t("zugang_tage", { tage: "30" }) });
  await page.getByRole("button", { name: t("zugang_anlegen") }).click();
  await expect(page.getByText(t("zugang_neu"))).toBeVisible();
  const feld = page.getByLabel(t("zugang_token", { name: "Tabelle" }));
  const token = await feld.inputValue();
  expect(token).toMatch(/^soll_/);
  const zeile = page.getByRole("row", { name: /Tabelle/ });
  await expect(zeile).toContainText(token.slice(0, 9));
  await expect(zeile).toContainText(t("zugang_nie"));

  for (const theme of ["light", "dark"] as const) {
    await thema(page, theme);
    expect((await new AxeBuilder({ page }).analyze()).violations, theme).toEqual([]);
  }

  const programm = mitToken(page, token);
  const betrieb = await programm.betrieb();
  expect(betrieb.status()).toBe(200);
  expect(await betrieb.json()).toMatchObject({ name: "Weber Haustechnik" });
  const werkzeug = await programm.mcp({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "betrieb_lesen",
      arguments: {},
      _meta: {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {},
      },
    },
  });
  expect(werkzeug.status()).toBe(200);
  expect((await werkzeug.json()).result).toMatchObject({
    isError: false,
    structuredContent: { name: "Weber Haustechnik" },
  });

  // after a reload the token is gone from the page, the row with the day of its use stays
  await page.reload();
  await expect(page.getByText(t("zugang_neu"))).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Tabelle/ })).not.toContainText(t("zugang_nie"));

  const knopf = page.getByRole("button", { name: t("zugang_widerrufen", { name: "Tabelle" }) });
  const frage = page.getByRole("dialog");
  await knopf.click();
  await expect(frage).toContainText(t("zugang_widerrufen_text"));
  await frage.getByRole("button", { name: t("abbrechen") }).click();
  await expect(knopf).toBeFocused();
  expect((await programm.betrieb()).status()).toBe(200);
  await knopf.click();
  await frage.getByRole("button", { name: t("zugang_widerrufen_knopf"), exact: true }).click();
  await expect(page.getByText(t("zugaenge_leer"))).toBeVisible();
  expect((await programm.betrieb()).status()).toBe(401);
  // the row is gone with its button: the focus goes to the heading, not back to the top of the page
  await expect(page.getByRole("heading", { name: t("zugaenge_titel") })).toBeFocused();
});

/**
 * #217: the server now removes expired tokens by itself, so an open page can still list one that is
 * gone. Revoking it must take it off the list, not leave it there with "could not be saved".
 */
test("revoking a token the server has already removed takes it off the list", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_konto") }).click();
  await page.getByLabel(t("zugang_name"), { exact: true }).fill("Alt");
  await page.getByRole("button", { name: t("zugang_anlegen") }).click();
  const zeile = page.getByRole("row", { name: /Alt/ });
  await expect(zeile).toBeVisible();

  // gone on the server, as after the run that deletes what has expired
  const { zugaenge } = (await (await page.request.get("/api/v1/zugaenge")).json()) as {
    zugaenge: { zugangId: string }[];
  };
  const weg = await page.request.delete(`/api/v1/zugaenge/${zugaenge[0]?.zugangId}`, {
    headers: { origin: new URL(page.url()).origin },
  });
  expect(weg.status()).toBe(200);

  const gesendet: string[] = [];
  page.on("request", (r) => r.method() === "DELETE" && gesendet.push(r.url()));
  await zeile.getByRole("button").click();
  // a double click sends it once
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("zugang_widerrufen_knopf"), exact: true })
    .dblclick();
  await expect(zeile).toHaveCount(0);
  expect(gesendet).toHaveLength(1);
});

test("a refused revocation says so and gives the focus back to its button", async ({ page }) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_konto") }).click();
  await page.getByLabel(t("zugang_name"), { exact: true }).fill("Tabelle");
  await page.getByRole("button", { name: t("zugang_anlegen") }).click();
  await page.route("**/api/v1/zugaenge/**", (route) => route.abort());
  const knopf = page.getByRole("button", { name: t("zugang_widerrufen", { name: "Tabelle" }) });
  await knopf.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t("zugang_widerrufen_knopf"), exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(t("fehler_speichern"));
  await expect(knopf).toBeFocused();
});

test("closing the question while it is sent neither sends twice nor loses the focus", async ({
  page,
}) => {
  await betriebAnlegen(page);
  await page.goto("/einstellungen");
  await page.getByRole("tab", { name: t("einstellungen_tab_konto") }).click();
  await page.getByLabel(t("zugang_name"), { exact: true }).fill("Tabelle");
  await page.getByRole("button", { name: t("zugang_anlegen") }).click();
  const antworten = Promise.withResolvers<void>();
  await page.route("**/api/v1/zugaenge/**", async (route) => {
    await antworten.promise;
    await route.continue();
  });
  const knopf = page.getByRole("button", { name: t("zugang_widerrufen", { name: "Tabelle" }) });
  const ja = page
    .getByRole("dialog")
    .getByRole("button", { name: t("zugang_widerrufen_knopf"), exact: true });
  await knopf.click();
  await ja.click();
  await page.keyboard.press("Escape");
  await knopf.click();
  await expect(ja).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(knopf).toBeFocused();
  antworten.resolve();
  await expect(page.getByText(t("zugaenge_leer"))).toBeVisible();
  await expect(page.getByRole("heading", { name: t("zugaenge_titel") })).toBeFocused();
});
