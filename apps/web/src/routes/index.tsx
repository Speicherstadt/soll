import { createFileRoute, Link } from "@tanstack/solid-router";
import { Loading, onSettled, Show } from "solid-js";
import { knopfLink } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import { ErsterSchritt } from "../projekte/ersterSchritt.tsx";
import { Leer, Seite } from "../rahmen/seite.tsx";
import { hatRolle } from "../sitzung/rolle.ts";
import { aktuelleModule, aktuellerBetrieb, sitzungNeu } from "../sitzung/sitzung.ts";
import { buchtProjektzeit } from "../stoppuhr/bucht.ts";
import { Stoppuhr } from "../stoppuhr/stoppuhr.tsx";
import { Stempeln } from "../zeiten/stempeln.tsx";

/** Whether the person signed in is an owner who does not stamp (#141) */
const stempeltNicht = () =>
  aktuelleModule().arbeitszeit && aktuellerBetrieb()?.stempeltNicht === true;

/**
 * An owner may become an employee while their app is open, and then has to stamp: while Heute shows no
 * stamp card, it asks the server again on opening, on coming back to the app and with the network
 * back. Without a network what the device last knew stays.
 */
const useNeuFragen = () =>
  onSettled(() => {
    const fragen = () => {
      if (stempeltNicht() && document.visibilityState === "visible") void sitzungNeu();
    };
    fragen();
    document.addEventListener("visibilitychange", fragen);
    window.addEventListener("focus", fragen);
    window.addEventListener("online", fragen);
    return () => {
      document.removeEventListener("visibilitychange", fragen);
      window.removeEventListener("focus", fragen);
      window.removeEventListener("online", fragen);
    };
  });

/** Where there is no stopwatch either: why, and for an owner who does not stamp the way to the records */
const OhneStempelkarte = () => (
  <Show when={stempeltNicht()} fallback={<Leer text={m.heute_ohne_arbeitszeit()} />}>
    <div class="flex flex-col items-start gap-3">
      <Leer text={m.heute_stempelt_nicht()} />
      <Link to="/zeiten" class={knopfLink}>
        {m.nav_zeiten()}
      </Link>
    </div>
  </Show>
);

/**
 * Heute: the stamp button and the running day with working time, the stopwatch with project time
 * (S-602) beside it; without working time (a business without employees, S-603) the stopwatch has
 * the whole width, with the running week (#143). So it does for an owner who does not stamp (#141),
 * with the stamp card above it only while a shift is open, so that Gehen is seen at once.
 */
const Heute = () => {
  useNeuFragen();
  return (
    <Seite titel={m.nav_heute()}>
      <Show
        when={aktuelleModule().arbeitszeit && !stempeltNicht()}
        fallback={
          <div class="flex flex-col gap-6">
            <Show when={stempeltNicht()}>
              <Stempeln nurOffenes />
            </Show>
            <Show when={buchtProjektzeit()} fallback={<OhneStempelkarte />}>
              {/* owner and planner keep customers and orders (rollen.ts on the server) */}
              <Show when={!aktuelleModule().arbeitszeit && hatRolle("inhaber", "planer")}>
                <Loading>
                  <ErsterSchritt />
                </Loading>
              </Show>
              <Stoppuhr mitWoche />
            </Show>
          </div>
        }
      >
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
          <Stempeln />
          <Show when={buchtProjektzeit()}>
            <Stoppuhr />
          </Show>
        </div>
      </Show>
    </Seite>
  );
};

export const Route = createFileRoute("/")({ component: Heute });
