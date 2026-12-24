import { Button, Icon } from "@soll/ui";
import { ChevronRight } from "lucide";
import { For, Show } from "solid-js";
import { m } from "../paraglide/messages.js";
import { datumText } from "../projekte/werte.ts";
import type { Mitglied } from "./personDialog.tsx";
import { rollenText } from "./personenText.ts";

/** Who has left, folded: their last day, to change or take back when it was wrong (#180) */
export const Ausgeschiedene = (props: {
  personen: readonly Mitglied[];
  onAendern: (mitglied: Mitglied) => void;
}) => (
  <Show when={props.personen.length > 0}>
    <details class="group rounded-lg border border-border">
      <summary class="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 font-medium hover:bg-accent">
        <Icon
          icon={ChevronRight}
          class="shrink-0 transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
        />
        {m.austritt_ausgeschieden({ anzahl: String(props.personen.length) })}
      </summary>
      <ul class="flex flex-col divide-y divide-border border-border border-t">
        <For each={props.personen}>
          {(mitglied) => (
            <li class="flex flex-wrap items-center gap-2 px-3 py-2">
              <div class="me-auto flex flex-col">
                <span>{mitglied.name}</span>
                <span class="text-[12px] text-muted-foreground">
                  {rollenText(mitglied.rolle)}
                  <Show when={mitglied.letzterTag}>
                    {(tag) => <> · {m.person_letzter_tag({ tag: datumText(tag()) })}</>}
                  </Show>
                </span>
              </div>
              <Button
                variant="outline"
                aria-label={m.austritt_aendern_fuer({ name: mitglied.name })}
                onClick={() => props.onAendern(mitglied)}
              >
                {m.austritt_aendern()}
              </Button>
            </li>
          )}
        </For>
      </ul>
    </details>
  </Show>
);
