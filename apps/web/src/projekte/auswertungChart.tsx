import { Icon, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { ChevronRight } from "lucide";
import { createMemo, createUniqueId, For } from "solid-js";
import uPlot from "uplot";
import { stundenAchseText } from "../charts/achsen.ts";
import { type ChartFarben, UPlotChart } from "../charts/uplotChart.tsx";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import type { Auswertung } from "./auswertungDaten.ts";
import { achsenTag, ohneRichtung, spanneText } from "./auswertungTage.ts";
import { type Balken, verlaufVon } from "./auswertungVerlauf.ts";

const ACHSEN_FONT = "11px Geist Mono Variable, ui-monospace, monospace";

/** Hours to draw; none for 0, whose empty bar would cut the baseline */
const hoehe = (minuten: number): number | null => (minuten === 0 ? null : minuten / 60);

const gesamt = (balken: Balken): number => balken.abrechenbarMinuten + balken.internMinuten;

/**
 * Stacked by drawing: the whole bar in the color of internal time, the billable part over its foot.
 * The legend names the parts in whole minutes, not what is drawn.
 */
const optionen = (
  balken: readonly Balken[],
  spalte: string,
  farben: ChartFarben,
): Omit<uPlot.Options, "width" | "height"> => {
  const paths = uPlot.paths.bars?.({ size: [0.7, 24] });
  const hoechste = Math.max(...balken.map(gesamt)) / 60;
  const teil = (label: string, farbe: string, minuten: (b: Balken) => number): uPlot.Series => ({
    label,
    // no outline: it would paint over a bar of 2 px, a short booking beside a full week
    width: 0,
    fill: farbe,
    ...(paths ? { paths } : {}),
    points: { show: false },
    value: (_u, _wert, _serie, index) => {
      const gewaehlt = index === null ? undefined : balken[index];
      return gewaehlt ? dauerText(minuten(gewaehlt)) : "–";
    },
  });
  return {
    scales: {
      x: { time: false, range: () => [-0.5, balken.length - 0.5] },
      y: { auto: false, range: [0, Math.max(2, Math.ceil(hoechste / 2) * 2)] },
    },
    axes: [
      {
        stroke: farben.mutedForeground,
        font: ACHSEN_FONT,
        grid: { show: false },
        ticks: { show: false },
        size: 28,
        space: 48,
        incrs: [1, 2, 5, 7, 14],
        values: (_u, werte) =>
          werte.map((wert) => {
            const gewaehlt = balken[wert];
            return gewaehlt ? achsenTag(gewaehlt.von, getLocale()) : "";
          }),
      },
      {
        stroke: farben.mutedForeground,
        font: ACHSEN_FONT,
        grid: { stroke: farben.border, width: 1 },
        ticks: { show: false },
        space: 24,
        incrs: [1, 2, 5, 10, 20, 50, 100, 200, 500],
        size: 52,
        values: (_u, werte) => werte.map(stundenAchseText),
      },
    ],
    series: [
      {
        label: spalte,
        value: (_u, wert) => {
          const gewaehlt = wert == null ? undefined : balken[wert];
          return gewaehlt ? ohneRichtung(spanneText(gewaehlt, getLocale())) : "–";
        },
      },
      // drawn first, under the billable part, but named after it in the legend
      {
        ...teil(m.auslastung_intern(), farben.mutedForeground, (b) => b.internMinuten),
        class: "order-1",
      },
      teil(m.auslastung_abrechenbar(), farben.primary, (b) => b.abrechenbarMinuten),
    ],
    cursor: { drag: { x: false, y: false }, points: { show: false } },
  };
};

const Zeit = (props: { minuten: number }) => (
  <Td class="py-1.5 text-end">
    <span
      dir="ltr"
      class={["font-mono tabular-nums", { "text-muted-foreground": props.minuten === 0 }]}
    >
      {dauerText(props.minuten)}
    </span>
  </Td>
);

/** The values of the bars as text, for whoever does not see the chart or its colors */
const Werte = (props: { balken: Balken[]; titel: string; spalte: string }) => (
  <Table beschriftung={props.titel}>
    <Thead>
      <Tr>
        <Th>{props.spalte}</Th>
        <Th class="text-end">{m.auslastung_abrechenbar()}</Th>
        <Th class="text-end">{m.auslastung_intern()}</Th>
      </Tr>
    </Thead>
    <Tbody>
      <For each={props.balken}>
        {(balken) => (
          <Tr>
            <Td class="py-1.5">{spanneText(balken, getLocale())}</Td>
            <Zeit minuten={balken.abrechenbarMinuten} />
            <Zeit minuten={balken.internMinuten} />
          </Tr>
        )}
      </For>
    </Tbody>
  </Table>
);

/** The booked hours of the selection per day or week, billable and internal, and the same as a table */
export const AuswertungChart = (props: { auswertung: Auswertung }) => {
  const id = createUniqueId();
  const verlauf = createMemo(() => verlaufVon(props.auswertung));
  const titel = () =>
    verlauf().jeWoche ? m.auswertung_chart_je_woche() : m.auswertung_chart_je_tag();
  const spalte = () => (verlauf().jeWoche ? m.auswertung_chart_woche() : m.stoppuhr_tag());
  const daten = (): uPlot.AlignedData => {
    const { balken } = verlauf();
    return [
      balken.map((_, index) => index),
      balken.map((b) => hoehe(gesamt(b))),
      balken.map((b) => hoehe(b.abrechenbarMinuten)),
    ];
  };
  return (
    <section
      aria-labelledby={id}
      class="flex flex-col gap-3 rounded-xl border border-border bg-background p-4"
    >
      <h3 id={id} class="font-semibold text-[13px]">
        {titel()}
      </h3>
      <UPlotChart
        label={m.auswertung_chart_label({
          titel: titel(),
          summe: dauerText(props.auswertung.summe.minuten),
        })}
        hoehe={180}
        daten={daten()}
        optionen={(farben) => optionen(verlauf().balken, spalte(), farben)}
      />
      <details class="group">
        <summary class="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-sm text-[13px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground md:min-h-8">
          <Icon
            icon={ChevronRight}
            class="transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
          />
          {m.auswertung_chart_tabelle()}
        </summary>
        <Werte balken={verlauf().balken} titel={titel()} spalte={spalte()} />
      </details>
    </section>
  );
};
