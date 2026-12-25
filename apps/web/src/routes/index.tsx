import { createFileRoute } from "@tanstack/solid-router";
import { Loading, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { ErsterSchritt } from "../projekte/ersterSchritt.tsx";
import { Leer, Seite } from "../rahmen/seite.tsx";
import { hatRolle } from "../sitzung/rolle.ts";
import { aktuelleModule } from "../sitzung/sitzung.ts";
import { buchtProjektzeit } from "../stoppuhr/bucht.ts";
import { Stoppuhr } from "../stoppuhr/stoppuhr.tsx";
import { ImBetrieb } from "../zeiten/imBetrieb.tsx";
import { Stempeln } from "../zeiten/stempeln.tsx";

/**
 * Heute: the stamp button and the running day with working time, the stopwatch with project time
 * beside it; without working time (a business without employees) the stopwatch has
 * the whole width, with the running week (#143). Owner and planner see the business below (#138).
 */
const Heute = () => (
  <Seite titel={m.nav_heute()}>
    <Show
      when={aktuelleModule().arbeitszeit}
      fallback={
        <Show when={buchtProjektzeit()} fallback={<Leer text={m.heute_ohne_arbeitszeit()} />}>
          {/* owner and planner keep customers and orders (rollen.ts on the server) */}
          <Show when={hatRolle("inhaber", "planer")}>
            <Loading>
              <ErsterSchritt />
            </Loading>
          </Show>
          <Stoppuhr mitWoche />
        </Show>
      }
    >
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
        <Stempeln />
        <Show when={buchtProjektzeit()}>
          <Stoppuhr />
        </Show>
      </div>
      <Show when={hatRolle("inhaber", "planer")}>
        <Loading>
          <ImBetrieb />
        </Loading>
      </Show>
    </Show>
  </Seite>
);

export const Route = createFileRoute("/")({ component: Heute });
