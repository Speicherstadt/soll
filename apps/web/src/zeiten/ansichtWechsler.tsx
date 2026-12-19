import type { Monat } from "@soll/arbeitszeit";
import { Link, useSearch } from "@tanstack/solid-router";
import { knopfLink } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";

const AKTIV =
  "inline-flex min-h-11 items-center rounded-md bg-background px-3.5 font-medium text-foreground shadow-xs md:min-h-8";
const INAKTIV =
  "inline-flex min-h-11 items-center rounded-md px-3.5 font-medium text-muted-foreground transition-colors hover:text-foreground md:min-h-8";

/**
 * Shared view switcher between a day and a week (/zeiten) and the monthly closing (/monat), so
 * switching back and forth is always one click from the same place; the person and the day chosen
 * go along (#139)
 */
export const ZeitenWechsler = (props: { aktiv: "tag" | "woche" | "monat" }) => {
  const suche = useSearch({ strict: false });
  const person = () => (suche() as { person?: string }).person;
  const datum = () => (suche() as { datum?: string }).datum;
  const klasse = (ansicht: typeof props.aktiv) => (props.aktiv === ansicht ? AKTIV : INAKTIV);
  const aktuell = (ansicht: typeof props.aktiv) => (props.aktiv === ansicht ? "page" : undefined);
  return (
    <div class="flex flex-wrap items-center justify-between gap-3">
      <nav
        aria-label={m.nav_zeiten()}
        class="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-border bg-muted p-1"
      >
        <Link
          to="/zeiten"
          search={{ datum: datum(), person: person() }}
          aria-current={aktuell("tag")}
          class={klasse("tag")}
        >
          {m.zeiten_tag()}
        </Link>
        <Link
          to="/zeiten"
          search={{ ansicht: "woche", datum: datum(), person: person() }}
          aria-current={aktuell("woche")}
          class={klasse("woche")}
        >
          {m.zeiten_woche()}
        </Link>
        <Link
          to="/monat"
          search={{ monat: datum()?.slice(0, 7) as Monat | undefined, person: person() }}
          aria-current={aktuell("monat")}
          class={klasse("monat")}
        >
          {m.monat_titel()}
        </Link>
      </nav>
      <Link to="/export" class={knopfLink}>
        {m.pruefexport_titel()}
      </Link>
    </div>
  );
};
