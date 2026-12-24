import type { Tag } from "@soll/arbeitszeit";
import { Show } from "solid-js";
import { feiertagName } from "./feiertage.ts";
import type { Woche } from "./typen.ts";

/**
 * The name of a day's holiday in the head of the day. It is German in every language, as in the
 * month: `lang` lets it hyphenate in a narrow column, `<bdi>` keeps "1. Weihnachtstag" in order in
 * a right-to-left page.
 */
export const Feiertag = (props: { feiertage: Woche["feiertage"]; tag: Tag; class?: string }) => (
  <Show when={feiertagName(props.feiertage, props.tag)}>
    {(name) => (
      <span class={props.class}>
        <bdi lang="de">{name()}</bdi>
      </span>
    )}
  </Show>
);

/** Below the day in a narrow column of the week or the month */
export const SPALTE = "block hyphens-auto wrap-anywhere text-[11px] leading-tight";
