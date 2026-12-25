import { type CDPSession, expect, type Page } from "@playwright/test";
import { t } from "./kiosk.ts";

declare global {
  interface Window {
    __pinStand: string[];
  }
}

/** An EM4100 number as the usual USB readers type it: ten decimal digits with leading zeros */
export const NUMMER = "0040856714";
/** Another tag, from a reader set to all five bytes in hex */
export const NUMMER_HEX = "0103a1b2c4";

/** Well below the 30 ms onScan.js expects of a scanner on average; an assumption, not measured on a device */
export const LESER_MS = 10;
/** The fastest mean interval seen in people typing (Dhakal et al., CHI 2018: "a lower bound of about 60 ms") */
export const MENSCH_MS = 60;

/** One key and the milliseconds since the one before */
export type Anschlag = { key: string; nach: number };

export const anschlaege = (zeichen: string, nach: number, enter = true): Anschlag[] =>
  [...zeichen, ...(enter ? ["Enter"] : [])].map((key) => ({ key, nach }));

const tasteFuer = (key: string) =>
  key === "Enter"
    ? { key, code: "Enter", text: "\r", windowsVirtualKeyCode: 13 }
    : {
        key,
        code: /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`,
        text: key,
        windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0),
      };

const sitzungen = new WeakMap<Page, CDPSession>();

/**
 * The keyboard of a page, plugged in once: opening or closing a DevTools session while the page is
 * offline makes the browser report the network as back, and the kiosk reloads on that
 */
export const tastatur = async (page: Page): Promise<CDPSession> => {
  const cdp = sitzungen.get(page) ?? (await page.context().newCDPSession(page));
  sitzungen.set(page, cdp);
  return cdp;
};

/**
 * Keys as the operating system reports them, each with its own time: the interval is what tells a
 * reader from a person, so it must not depend on how busy the machine running the test is
 */
export const tasten = async (page: Page, folge: readonly Anschlag[]) => {
  const cdp = await tastatur(page);
  const dauer = folge.reduce((summe, a) => summe + a.nach, 0);
  const beginn = Date.now() - dauer;
  const zeiten = folge.map((_, i) =>
    folge.slice(0, i + 1).reduce((summe, a) => summe + a.nach, beginn),
  );
  await Promise.all(
    folge.flatMap((anschlag, i) => {
      const taste = { ...tasteFuer(anschlag.key), timestamp: (zeiten[i] ?? 0) / 1000 };
      return [
        cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...taste }),
        cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...taste }),
      ];
    }),
  );
};

/** A tag held to the reader */
export const lesen = (page: Page, nummer: string, enter = true) =>
  tasten(page, anschlaege(nummer, LESER_MS, enter));

/** A PIN typed on the keyboard as fast as a person can, confirmed with Enter */
export const pinTastatur = (page: Page, pin: string) => tasten(page, anschlaege(pin, MENSCH_MS));

/** Notes every state of the PIN's dots from now on, also one shown for a single frame */
export const pinBeobachten = (tablet: Page) =>
  tablet.evaluate(() => {
    window.__pinStand = [];
    new MutationObserver((aenderungen) => {
      for (const { target } of aenderungen) {
        const stand = (target as Element).getAttribute("aria-label");
        if (stand) window.__pinStand.push(stand);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-label"] });
  });

/** Whether the PIN stayed empty since `pinBeobachten` */
export const pinBliebLeer = async (tablet: Page) => {
  await expect(
    tablet.getByRole("img", { name: t("kiosk_pin_stand", { anzahl: 0 }), exact: true }),
  ).toBeVisible();
  expect(await tablet.evaluate(() => window.__pinStand)).toEqual([]);
};

export const karteWartet = (tablet: Page) =>
  expect(tablet.getByText(t("kiosk_karte_pin"))).toBeVisible();
