import { createFileRoute } from "@tanstack/solid-router";
import { Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { Leer, Seite } from "../rahmen/seite.tsx";
import { aktuelleModule } from "../sitzung/sitzung.ts";
import { buchtProjektzeit } from "../stoppuhr/bucht.ts";
import { Stoppuhr } from "../stoppuhr/stoppuhr.tsx";
import { Stempeln } from "../zeiten/stempeln.tsx";

/**
 * Heute: the stamp button and the running day with working time, the stopwatch with project time
 * (S-602) beside it; without working time (a business without employees, S-603) the stopwatch has
 * the whole width, with the running week (#143)
 */
const Heute = () => (
  <Seite titel={m.nav_heute()}>
    <Show
      when={aktuelleModule().arbeitszeit}
      fallback={
        <Show when={buchtProjektzeit()} fallback={<Leer text={m.heute_ohne_arbeitszeit()} />}>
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
    </Show>
  </Seite>
);

export const Route = createFileRoute("/")({ component: Heute });
