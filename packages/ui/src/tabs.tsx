import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, createUniqueId, For } from "solid-js";
import { PFEIL, reiterPfeile } from "./reiterPfeile.tsx";
import { istRtl, naechsterIndex } from "./tastatur.ts";

export type Tab = { id: string; label: string; inhalt: () => JSX.Element };

export type TabsProps = {
  label: string;
  tabs: readonly Tab[];
  start?: string | undefined;
  onWechsel?: ((id: string) => void) | undefined;
};

/**
 * Tabs with a roving tab stop: Tab reaches the active tab, arrows (mirrored in right-to-left text),
 * Home and End choose another, the panel follows at once (ARIA Authoring Practices, tabs).
 */
export const Tabs = (props: TabsProps) => {
  const id = createUniqueId();
  const [aktiv, setAktiv] = createSignal<string | undefined>(() => props.start);
  const gewaehlt = () =>
    props.tabs.some((tab) => tab.id === aktiv()) ? aktiv() : props.tabs[0]?.id;
  let leiste: HTMLDivElement | undefined;
  const aktivieren = (tabId: string) => {
    setAktiv(tabId);
    props.onWechsel?.(tabId);
  };
  const { messen, pfeile } = reiterPfeile(() => leiste);
  // on a phone the row scrolls sideways: bring the chosen tab into view, on loading too
  createEffect(
    () => [gewaehlt(), props.tabs.length],
    () => {
      // braces: an effect returns only its cleanup
      const zeigen = () => {
        // the row only: scrollIntoView would move the page too
        const tab = leiste?.querySelector('[aria-selected="true"]')?.getBoundingClientRect();
        const rahmen = leiste?.getBoundingClientRect();
        if (!tab || !rahmen) return;
        leiste?.scrollBy({
          left:
            Math.min(0, tab.left - rahmen.left - PFEIL) +
            Math.max(0, tab.right - rahmen.right + PFEIL),
        });
        messen();
      };
      zeigen();
      // a web font that arrives later widens the tabs
      void document.fonts.ready.then(zeigen);
      if (!leiste) return;
      const groesse = new ResizeObserver(zeigen);
      groesse.observe(leiste);
      return () => groesse.disconnect();
    },
  );
  const waehlen = (index: number) => {
    const tab = props.tabs[index];
    if (!tab) return;
    aktivieren(tab.id);
    leiste?.querySelectorAll<HTMLElement>('[role="tab"]')[index]?.focus();
  };
  return (
    <div class="flex min-w-0 flex-col gap-4">
      <div class="relative w-fit max-w-full">
        <div
          role="tablist"
          aria-label={props.label}
          ref={(el) => {
            leiste = el;
          }}
          onScroll={messen}
          class="flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg border border-border bg-muted p-1 md:flex-wrap"
          onKeyDown={(event) => {
            const index = props.tabs.findIndex((tab) => tab.id === gewaehlt());
            const ziel = naechsterIndex(
              event.key,
              index,
              props.tabs.length,
              "horizontal",
              istRtl(event.currentTarget),
            );
            if (ziel === undefined) return;
            event.preventDefault();
            waehlen(ziel);
          }}
        >
          <For each={props.tabs}>
            {(tab) => (
              <button
                type="button"
                role="tab"
                id={`${id}-${tab.id}-tab`}
                aria-selected={gewaehlt() === tab.id ? "true" : "false"}
                aria-controls={`${id}-${tab.id}-panel`}
                tabindex={gewaehlt() === tab.id ? "0" : "-1"}
                class={[
                  "min-h-11 shrink-0 whitespace-nowrap rounded-md px-3 font-medium outline-hidden transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-foreground md:min-h-8",
                  {
                    "bg-background text-foreground shadow-xs": gewaehlt() === tab.id,
                    "text-muted-foreground hover:text-foreground": gewaehlt() !== tab.id,
                  },
                ]}
                onClick={() => aktivieren(tab.id)}
              >
                {tab.label}
              </button>
            )}
          </For>
        </div>
        {pfeile()}
      </div>
      <For each={props.tabs}>
        {(tab) => (
          <div
            role="tabpanel"
            id={`${id}-${tab.id}-panel`}
            aria-labelledby={`${id}-${tab.id}-tab`}
            hidden={gewaehlt() !== tab.id}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: a tab panel takes the focus (ARIA tabs pattern)
            tabindex="0"
          >
            {gewaehlt() === tab.id ? tab.inhalt() : null}
          </div>
        )}
      </For>
    </div>
  );
};
