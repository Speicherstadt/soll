/** How long the kiosk shows that it starts again before it reloads after an error */
export const NEULADEN_NACH_FEHLER_MS = 5000;

type Fenster = Pick<Window, "addEventListener" | "removeEventListener">;

/** How often a kiosk that stays open for weeks asks whether the server has a new version */
export const VERSION_FRAGEN_MS = 60 * 60_000;
const FREI_FRAGEN_MS = 1000;

type Dienste = {
  controller: unknown;
  getRegistration: () => Promise<{ update: () => Promise<unknown> } | undefined>;
  addEventListener: (name: "controllerchange", h: () => void) => void;
  removeEventListener: (name: "controllerchange", h: () => void) => void;
};

/**
 * The kiosk is never opened again by anybody, so it loads a new version itself: it looks for one
 * every hour and reloads once the new service worker is in charge and nobody is at the tablet
 * (`frei`). The first worker of a new tablet replaces none and needs no reload. Returns the cleanup.
 */
export const neuladenBeiNeuerVersion = (deps: {
  dienste: Dienste | undefined;
  frei: () => boolean;
  neuladen: () => void;
}) => {
  const { dienste } = deps;
  if (!dienste) return () => undefined;
  const hatte = { controller: Boolean(dienste.controller), neu: false };
  const gewechselt = () => {
    hatte.neu ||= hatte.controller;
    hatte.controller = true;
  };
  const fragen = setInterval(() => {
    dienste
      .getRegistration()
      .then((r) => r?.update())
      .catch(() => undefined);
  }, VERSION_FRAGEN_MS);
  const warten = setInterval(() => {
    if (!hatte.neu || !deps.frei()) return;
    hatte.neu = false;
    deps.neuladen();
  }, FREI_FRAGEN_MS);
  dienste.addEventListener("controllerchange", gewechselt);
  return () => {
    clearInterval(fragen);
    clearInterval(warten);
    dienste.removeEventListener("controllerchange", gewechselt);
  };
};

/**
 * A kiosk nobody tends must heal itself (S-801): after an uncaught error it says so and reloads,
 * and when the network comes back it reloads at once, so it runs on the current state and code.
 * Returns the cleanup.
 */
export const neuladenBeiFehler = (deps: {
  fenster: Fenster;
  neuladen: () => void;
  melden: () => void;
  warten: (aufgabe: () => void, ms: number) => unknown;
}) => {
  let geplant = false;
  const nachFehler = () => {
    if (geplant) return;
    geplant = true;
    deps.melden();
    deps.warten(deps.neuladen, NEULADEN_NACH_FEHLER_MS);
  };
  const online = () => deps.neuladen();
  deps.fenster.addEventListener("error", nachFehler);
  deps.fenster.addEventListener("unhandledrejection", nachFehler);
  deps.fenster.addEventListener("online", online);
  return () => {
    deps.fenster.removeEventListener("error", nachFehler);
    deps.fenster.removeEventListener("unhandledrejection", nachFehler);
    deps.fenster.removeEventListener("online", online);
  };
};
