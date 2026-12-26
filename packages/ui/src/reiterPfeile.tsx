import { ChevronLeft, ChevronRight } from "lucide";
import { createSignal, Show } from "solid-js";
import { Icon } from "./icon.tsx";

/** Width of an arrow (w-11) plus the row's padding: the chosen tab stays clear of it. */
export const PFEIL = 48;

/**
 * A scrolling row that ends between two tabs looks complete, so an arrow lies on each side with
 * hidden tabs. Sides are physical, right-to-left text needs no case of its own.
 */
export const reiterPfeile = (leiste: () => HTMLDivElement | undefined) => {
  const [links, setLinks] = createSignal(false);
  const [rechts, setRechts] = createSignal(false);
  const messen = () => {
    const zeile = leiste();
    if (!zeile) return;
    const rahmen = zeile.getBoundingClientRect();
    const tabs = [...zeile.children].map((tab) => tab.getBoundingClientRect());
    setLinks(tabs.some((tab) => tab.left < rahmen.left - 1));
    setRechts(tabs.some((tab) => tab.right > rahmen.right + 1));
  };
  const blaettern = (richtung: -1 | 1) => {
    const zeile = leiste();
    zeile?.scrollBy({ left: richtung * (zeile.clientWidth - 2 * PFEIL) });
  };
  const pfeil = (richtung: -1 | 1) => (
    // a touch aid only: the arrow keys and screen readers reach every tab anyway
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: tabindex -1, never focused by keyboard
    <button
      type="button"
      aria-hidden="true"
      tabindex="-1"
      data-testid={richtung < 0 ? "reiter-links" : "reiter-rechts"}
      class={[
        "absolute inset-y-0 flex w-11 items-center justify-center border border-border bg-muted text-muted-foreground md:hidden",
        richtung < 0 ? "left-0 rounded-l-lg" : "right-0 rounded-r-lg",
      ]}
      onClick={() => blaettern(richtung)}
    >
      <Icon icon={richtung < 0 ? ChevronLeft : ChevronRight} size={16} />
    </button>
  );
  const pfeile = () => (
    <>
      <Show when={links()}>{pfeil(-1)}</Show>
      <Show when={rechts()}>{pfeil(1)}</Show>
    </>
  );
  return { messen, pfeile };
};
