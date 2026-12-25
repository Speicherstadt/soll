import { expect, type Page } from "@playwright/test";
import { t } from "./kiosk.ts";

/**
 * Whether the tablet registered the key of its offline queue (IndexedDB "soll-kiosk", S-803); the
 * database is opened only once the kiosk made it, as opening creates an empty one
 */
const schluesselAngemeldet = (tablet: Page) =>
  tablet.evaluate(
    async () =>
      (await indexedDB.databases()).some((db) => db.name === "soll-kiosk") &&
      new Promise<boolean>((fertig) => {
        const offen = indexedDB.open("soll-kiosk");
        offen.onerror = () => fertig(false);
        offen.onsuccess = () => {
          const db = offen.result;
          if (!db.objectStoreNames.contains("geraete")) return fertig(false);
          const alle = db.transaction("geraete").objectStore("geraete").getAll();
          alle.onsuccess = () =>
            fertig((alle.result as { angemeldet: string }[]).some((g) => g.angemeldet === "ja"));
          alle.onerror = () => fertig(false);
        };
      }),
  );

export const ohneNetzBereit = async (tablet: Page) => {
  await expect.poll(() => schluesselAngemeldet(tablet), { timeout: 15_000 }).toBe(true);
  await tablet.context().setOffline(true);
  await expect(tablet.getByTestId("netz")).toContainText(t("kiosk_netz_aus"));
};

/** A credential given without a network: the choice without a state, then the stamp kept */
export const ohneNetzStempeln = async (
  tablet: Page,
  knopf: string,
  art: string,
  wartend: number,
) => {
  await expect(tablet.getByRole("heading", { name: t("kiosk_offline_titel") })).toBeVisible();
  await tablet.getByRole("button", { name: t(knopf), exact: true }).click();
  await expect(tablet.getByRole("status", { name: t("kiosk_gespeichert") })).toContainText(
    new RegExp(`^${art} um \\d\\d:\\d\\d gespeichert`),
  );
  await expect(tablet.getByTestId("wartend")).toHaveText(t("kiosk_wartend", { anzahl: wartend }));
  await expect(tablet.getByRole("region", { name: t("kiosk_pin_eingeben") })).toBeVisible({
    timeout: 10_000,
  });
};

const nutzerIdVon = (jonas: Page, name: string) =>
  jonas.evaluate(async (gesucht) => {
    const antwort = await fetch("/api/v1/terminal/personen");
    const { personen } = (await antwort.json()) as {
      personen: { nutzerId: string; name: string }[];
    };
    return personen.find((p) => p.name === gesucht)?.nutzerId ?? "";
  }, name);

export const stempelVon = async (jonas: Page, name: string) => {
  const nutzerId = await nutzerIdVon(jonas, name);
  const tag = (await (
    await jonas.request.get(`/api/v1/arbeitszeit/tag?nutzerId=${nutzerId}`)
  ).json()) as { stempelungen: { art: string; quelle: string; offline: boolean }[] };
  return tag.stempelungen.map((s) => [s.art, s.quelle, s.offline]);
};
