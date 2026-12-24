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
 * (S-602); without working time (a business without employees, S-603) the page says so
 */
const Heute = () => (
  <Seite titel={m.nav_heute()}>
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
      <Show
        when={aktuelleModule().arbeitszeit}
        fallback={<Leer text={m.heute_ohne_arbeitszeit()} />}
      >
        <Stempeln />
      </Show>
      <Show when={buchtProjektzeit()}>
        <Stoppuhr />
      </Show>
    </div>
  </Seite>
);

export const Route = createFileRoute("/")({ component: Heute });
