import { Icon } from "@soll/ui";
import { Link, useLocation } from "@tanstack/solid-router";
import { For } from "solid-js";
import { m } from "../paraglide/messages.js";
import { aktuelleModule } from "../sitzung/sitzung.ts";
import { StoppuhrLeiste } from "../stoppuhr/leiste.tsx";
import { tabsFuer } from "./bereiche.ts";
import { aktiverTab } from "./module.ts";

/** The tab bar below md: targets of at least 44 px, reached by the thumb, above it the running stopwatch (DESIGN.md) */
export const TabLeiste = () => {
  const ort = useLocation();
  const tabs = () => tabsFuer(aktuelleModule());
  const aktiv = () => aktiverTab(ort().pathname, aktuelleModule());
  return (
    <div data-print-hidden class="fixed inset-x-0 bottom-0 z-40 bg-background md:hidden">
      <StoppuhrLeiste class="border-t border-border px-4 py-1" />
      <nav
        aria-label={m.nav_bereiche()}
        class="grid border-t border-border pb-[env(safe-area-inset-bottom)]"
        style={{ "grid-template-columns": `repeat(${tabs().length}, minmax(0, 1fr))` }}
      >
        <For each={tabs()}>
          {(tab) => (
            <Link
              to={tab.pfad}
              activeOptions={{ exact: true }}
              aria-current={aktiv() === tab.pfad ? "page" : undefined}
              class="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
            >
              <Icon icon={tab.icon} size={22} />
              {tab.name()}
            </Link>
          )}
        </For>
      </nav>
    </div>
  );
};
