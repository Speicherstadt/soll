import { expect, type Page, test } from "@playwright/test";
import { senden, weberMitSandra } from "./betrieb.ts";
import { messagesOf } from "./locales.ts";
import { stempelungenAufklappen } from "./seiten.ts";

test.use({ locale: "de" });
const de = messagesOf("de");
const t = (key: string, werte: Record<string, string> = {}) =>
  Object.entries(werte).reduce(
    (text, [name, wert]) => text.replace(`{${name}}`, wert),
    de[key] ?? key,
  );

const knopf = (page: Page, key: string) => page.getByRole("button", { name: t(key), exact: true });
const liste = (page: Page) => page.getByRole("list", { name: t("stempelungen_titel") });
const wartend = (page: Page) => page.getByTestId("wartend");

/** Removes an entry from the device's queue, as if it got lost on the device (S-305) */
const eintragLoeschen = (page: Page, nummer: number) =>
  page.evaluate(
    (nr) =>
      new Promise<void>((fertig, fehler) => {
        const offen = indexedDB.open("soll-offline");
        offen.onerror = () => fehler(offen.error);
        offen.onsuccess = () => {
          const tx = offen.result.transaction("eintraege", "readwrite");
          const zeiger = tx.objectStore("eintraege").openCursor();
          zeiger.onsuccess = () => {
            const eintrag = zeiger.result;
            if (!eintrag) return;
            if ((eintrag.value as { nummer: number }).nummer === nr) eintrag.delete();
            eintrag.continue();
          };
          tx.oncomplete = () => fertig();
          tx.onerror = () => fehler(tx.error);
        };
      }),
    nummer,
  );

test("stamps without a network, sends it when the network is back and marks it offline @phone", async ({
  page,
  context,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();

  await context.setOffline(true);
  await knopf(page, "stempeln_kommen").click();
  // Heute counts on with the waiting stamp: the state changes without the server
  await expect(page.getByTestId("zustand")).toHaveText(/^Eingestempelt seit \d\d:\d\d$/);
  await expect(wartend(page)).toHaveText(t("offline_wartend", { anzahl: "1" }));
  await expect(page.getByText(t("offline_ohne_netz"))).toBeVisible();
  await knopf(page, "stempeln_pause_starten").click();
  await expect(page.getByTestId("zustand")).toHaveText(/^In Pause seit \d\d:\d\d$/);
  await expect(wartend(page)).toHaveText(t("offline_wartend", { anzahl: "2" }));
  await stempelungenAufklappen(page, t("stempelungen_titel"));
  await expect(liste(page).getByText(t("stempel_wartet"), { exact: true })).toHaveCount(2);
  // a stamp that is not on the server yet cannot be changed there
  await expect(liste(page).getByRole("button")).toHaveCount(0);

  await context.setOffline(false);
  await expect(wartend(page)).toBeHidden({ timeout: 40_000 });
  await expect(liste(page).getByRole("listitem")).toHaveCount(2);
  await expect(liste(page).getByText(t("stempel_offline"), { exact: true })).toHaveCount(2);
  await expect(page.getByTestId("zustand")).toHaveText(/^In Pause seit \d\d:\d\d$/);
  await expect(page.getByRole("heading", { name: t("luecke_titel") })).toBeHidden();

  // what the server has: two stamps of the device, numbered 1 and 2, marked offline
  const tag = await (await page.request.get("/api/v1/arbeitszeit/tag")).json();
  expect(
    tag.stempelungen.map((s: { art: string; offline: boolean; nummer: number }) => [
      s.art,
      s.offline,
      s.nummer,
    ]),
  ).toEqual([
    ["kommen", true, 1],
    ["pause_beginn", true, 2],
  ]);
  // online again, the next stamp goes live with the next number
  await knopf(page, "stempeln_pause_beenden").click();
  await expect(liste(page).getByRole("listitem")).toHaveCount(3);
  await expect(liste(page).getByText(t("stempel_offline"), { exact: true })).toHaveCount(2);
});

test("shows a gap in the numbers of a device to the person and to the owner @phone", async ({
  page,
  context,
  browser,
}) => {
  const { jonas } = await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await context.setOffline(true);
  await knopf(page, "stempeln_kommen").click();
  await knopf(page, "stempeln_pause_starten").click();
  await knopf(page, "stempeln_pause_beenden").click();
  await expect(wartend(page)).toHaveText(t("offline_wartend", { anzahl: "3" }));
  // number 2 gets lost on the device before it went out
  await eintragLoeschen(page, 2);
  await context.setOffline(false);
  await expect(wartend(page)).toBeHidden({ timeout: 40_000 });

  const luecke = page.getByRole("region", { name: t("luecke_titel") });
  await expect(luecke).toBeVisible();
  await expect(luecke).toContainText(/Gerät [0-9a-f]{8}: Nr\. 2 fehlt/);
  await expect(luecke).toContainText("Hinweis · § 3 Abs. 2 Nr. 1 ArbSchG");

  await jonas.goto("/zeiten");
  await jonas.getByLabel(t("zeiten_person")).selectOption({ label: "Sandra Kühn" });
  const fuerJonas = jonas.getByRole("region", { name: t("luecke_titel") });
  await expect(fuerJonas).toContainText(/Gerät [0-9a-f]{8}: Nr\. 2 fehlt/);
});

test("the notice of no network goes with the network's return, also after a look at the app", async ({
  page,
  context,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await expect(page.getByText(t("offline_ohne_netz"))).toBeVisible();
  const vergeblich = page.waitForEvent("requestfailed", (anfrage) =>
    anfrage.url().includes("/arbeitszeit/tag"),
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );
  await vergeblich;
  await context.setOffline(false);
  await expect(page.getByText(t("offline_ohne_netz"))).toHaveCount(0, { timeout: 5_000 });
});

test("a day that did not load again for want of a network loads by itself later", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(t("offline_ohne_netz"))).toHaveCount(0);
  const tag = (url: URL) => url.pathname === "/api/v1/arbeitszeit/tag";
  await page.route(tag, (route) => route.abort());
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );
  await expect(page.getByText(t("offline_ohne_netz"))).toBeVisible();
  await page.unroute(tag);
  // nothing waits and the browser reports no change: only the clock of the day asks again
  await expect(page.getByText(t("offline_ohne_netz"))).toHaveCount(0, { timeout: 20_000 });
});

test("a late day of a slow server stays when the load after it finds no network", async ({
  page,
  browser,
}) => {
  await weberMitSandra(page, browser, test.info());
  await page.goto("/");
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // stamped elsewhere: the day kept on the device does not know it
  await senden(page, "POST", "/api/v1/arbeitszeit/stempelungen", { art: "kommen" });
  const offen: (() => Promise<void>)[] = [];
  await page.route(
    (url) => url.pathname === "/api/v1/arbeitszeit/tag",
    (route) => {
      offen.push(() => route.continue());
    },
  );
  await page.clock.install();
  await page.reload();
  await expect.poll(() => offen.length).toBe(1);
  await page.clock.runFor(6_000);
  await expect(page.getByText(t("offline_ohne_netz"))).toBeVisible();
  await expect(knopf(page, "stempeln_kommen")).toBeVisible();
  // the day asks again by itself; now the first answer comes, the second never does
  await page.clock.runFor(10_000);
  await expect.poll(() => offen.length).toBe(2);
  const spaet = page.waitForResponse((r) => r.url().endsWith("/arbeitszeit/tag"));
  await offen[0]?.();
  await (await spaet).finished();
  await page.clock.runFor(16_000);
  await expect(knopf(page, "stempeln_pause_starten")).toBeVisible();
  await expect(page.getByText(t("offline_ohne_netz"))).toHaveCount(0);
});
