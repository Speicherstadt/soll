import { Calendar, ChevronLeft, ChevronRight } from "lucide";
import { createMemo, createSignal, createUniqueId, For, Show, untrack } from "solid-js";
import { cn } from "./cn.ts";
import { type DatumFeldProps, DatumInput, datumWert, istDatum } from "./datumFeld.tsx";
import { Icon } from "./icon.tsx";
import {
  datumLang,
  einheitName,
  heuteIso,
  type KalenderZelle,
  kalenderGitter,
  kalenderNachbar,
  monatVerschieben,
  wochentagKuerzel,
} from "./pickerDaten.ts";
import { pickerEreignisse } from "./pickerEreignisse.ts";
import { verankert } from "./popover.tsx";

export type DatePickerProps = DatumFeldProps & { class?: string };

const aktuelleSprache = () =>
  (typeof document !== "undefined" && document.documentElement.lang) || "de";

const MONAT_INDIZES = Array.from({ length: 12 }, (_, i) => i);
const JAHRE = Array.from({ length: 121 }, (_, i) => 1920 + i);

const NAV_KNOPF =
  "inline-flex size-10 md:size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-control-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground";

const monatName = (sprache: string, jahr: number, monat: number) =>
  new Intl.DateTimeFormat(sprache, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(jahr, monat, 1, 12)));

const KalenderPopover = (props: {
  id: string;
  anker: string;
  offen: boolean;
  sprache: string;
  jahr: number;
  monat: number;
  monatsNamen: readonly string[];
  vorTitel: string;
  nachTitel: string;
  wochentage: readonly string[];
  zellen: readonly KalenderZelle[];
  aktuell: string;
  heute: string;
  ref: (el: HTMLDivElement) => void;
  onSchritt: (delta: -1 | 1) => void;
  onAnsicht: (jahr: number, monat: number) => void;
  onWaehlen: (tag: string) => void;
}) => {
  let gitterRef: HTMLDivElement | undefined;
  const beiTaste = (event: KeyboardEvent, index: number) => {
    const rtl = typeof document !== "undefined" && document.documentElement.dir === "rtl";
    const ziel = kalenderNachbar(
      index,
      event.key,
      rtl,
      props.zellen.map((z) => z.deaktiviert),
    );
    if (ziel === undefined) return;
    event.preventDefault();
    gitterRef?.querySelectorAll<HTMLButtonElement>("button")[ziel]?.focus();
  };
  return (
    <div
      id={props.id}
      ref={props.ref}
      popover="manual"
      data-picker-popover={props.offen ? "date" : undefined}
      style={verankert(props.anker)}
      class="w-[296px] overscroll-contain rounded-xl border border-border bg-background p-3 text-foreground shadow-xl md:w-[280px]"
    >
      <Show when={props.offen}>
        <div class="mb-3 flex items-center justify-between gap-1">
          <button
            type="button"
            aria-label={props.vorTitel}
            class={NAV_KNOPF}
            onClick={() => props.onSchritt(-1)}
          >
            <Icon icon={ChevronLeft} size={14} class="rtl:rotate-180" />
          </button>
          <div class="flex items-center gap-1">
            <select
              aria-label={einheitName("month", props.sprache)}
              value={String(props.monat)}
              onChange={(e) => props.onAnsicht(props.jahr, Number(e.currentTarget.value))}
              class="h-10 cursor-pointer rounded-md border border-control-border bg-background px-1.5 pe-6 font-medium text-[12px] text-foreground outline-hidden focus-visible:outline-2 focus-visible:outline-foreground md:h-7"
            >
              <For each={MONAT_INDIZES}>
                {(m) => <option value={String(m)}>{props.monatsNamen[m]}</option>}
              </For>
            </select>
            <select
              aria-label={einheitName("year", props.sprache)}
              value={String(props.jahr)}
              onChange={(e) => props.onAnsicht(Number(e.currentTarget.value), props.monat)}
              class="h-10 cursor-pointer rounded-md border border-control-border bg-background px-1.5 pe-6 font-medium font-mono text-[12px] text-foreground tabular-nums outline-hidden focus-visible:outline-2 focus-visible:outline-foreground md:h-7"
            >
              <For each={JAHRE}>{(j) => <option value={String(j)}>{j}</option>}</For>
            </select>
          </div>
          <button
            type="button"
            aria-label={props.nachTitel}
            class={NAV_KNOPF}
            onClick={() => props.onSchritt(1)}
          >
            <Icon icon={ChevronRight} size={14} class="rtl:rotate-180" />
          </button>
        </div>

        <div class="mb-1.5 grid grid-cols-7 text-center">
          <For each={props.wochentage}>
            {(wt) => <span class="py-1 font-medium text-[11px] text-muted-foreground">{wt}</span>}
          </For>
        </div>

        <div ref={gitterRef} class="grid grid-cols-7 gap-0.5">
          <For each={props.zellen}>
            {(z, index) => {
              const gewaehlt = () => z.tag === props.aktuell;
              const istHeute = () => z.tag === props.heute;
              return (
                <button
                  type="button"
                  disabled={z.deaktiviert}
                  aria-label={datumLang(z.tag, props.sprache)}
                  aria-pressed={gewaehlt() ? "true" : "false"}
                  aria-current={istHeute() ? "date" : undefined}
                  class={cn(
                    "inline-flex size-10 items-center justify-center rounded-md text-[13px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-foreground md:size-8",
                    !z.deaktiviert && "cursor-pointer",
                    gewaehlt()
                      ? "bg-foreground font-semibold text-background shadow-xs"
                      : istHeute()
                        ? "bg-muted font-semibold text-foreground hover:bg-muted/80"
                        : z.imMonat
                          ? "text-foreground hover:bg-muted"
                          : "text-muted-foreground hover:bg-muted",
                    z.deaktiviert && "cursor-not-allowed opacity-35",
                  )}
                  onKeyDown={(e) => beiTaste(e, index())}
                  onClick={() => props.onWaehlen(z.tag)}
                >
                  {z.nummer}
                </button>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
};

const kalenderLabels = (sprache: () => string, ansicht: () => { jahr: number; monat: number }) => ({
  monatTitel: createMemo(() => monatName(sprache(), ansicht().jahr, ansicht().monat)),
  vorTitel: createMemo(() => {
    const m = monatVerschieben(ansicht().jahr, ansicht().monat, -1);
    return monatName(sprache(), m.jahr, m.monat);
  }),
  nachTitel: createMemo(() => {
    const m = monatVerschieben(ansicht().jahr, ansicht().monat, 1);
    return monatName(sprache(), m.jahr, m.monat);
  }),
  monatsNamen: createMemo(() => {
    const fmt = new Intl.DateTimeFormat(sprache(), { month: "short", timeZone: "UTC" });
    return MONAT_INDIZES.map((m) =>
      fmt.format(new Date(Date.UTC(2026, m, 1, 12))).replace(/\.$/, ""),
    );
  }),
  wochentage: createMemo(() => wochentagKuerzel(sprache())),
});

/** Open or closed, and the month on show: that of the field's day, else of today */
const kalenderZustand = (
  tag: () => string,
  gesperrt: () => boolean | undefined,
  popover: () => HTMLDivElement | undefined,
) => {
  const monatVon = (wert: string) => {
    const ref = istDatum(wert) ? wert : heuteIso();
    return { jahr: Number(ref.slice(0, 4)), monat: Number(ref.slice(5, 7)) - 1 };
  };
  const [offen, setOffen] = createSignal(false);
  const [ansicht, setAnsicht] = createSignal(untrack(() => monatVon(tag())));
  const setzeOffen = (auf: boolean) => {
    if (auf && gesperrt()) return;
    if (auf) setAnsicht(monatVon(tag()));
    setOffen(auf);
    if (auf && !popover()?.matches(":popover-open")) popover()?.showPopover();
    if (!auf && popover()?.matches(":popover-open")) popover()?.hidePopover();
  };
  return {
    offen,
    setzeOffen,
    ansicht,
    setAnsicht,
    zeige: (wert: string) => {
      if (istDatum(wert)) setAnsicht(monatVon(wert));
    },
  };
};

/**
 * Shadcn-style DatePicker: a text input paired with a top-layer Popover API calendar. It takes a day
 * in the form of the language (its placeholder) or as YYYY-MM-DD. `onValue` hears every input, as
 * YYYY-MM-DD or, while it is no day, as typed, and FormData reads the same: a form refuses such a
 * text, a view that loads for the day has to leave it out.
 */
export const DatePicker = (props: DatePickerProps) => {
  const popoverId = createUniqueId();
  const anker = `--date-${popoverId}`;
  const sprache = () => aktuelleSprache();
  let huelleRef: HTMLDivElement | undefined;
  let inputRef: HTMLInputElement | undefined;
  let popoverRef: HTMLDivElement | undefined;
  const [fokussiert, setFokussiert] = createSignal(false);
  const wert = datumWert(props, sprache, () => inputRef);
  const kalender = kalenderZustand(
    wert.aktuell,
    () => props.disabled,
    () => popoverRef,
  );
  const { offen, setzeOffen, ansicht, setAnsicht } = kalender;
  pickerEreignisse({
    offen,
    schliessen: () => setzeOffen(false),
    huelle: () => huelleRef,
    input: () => inputRef,
    beiReset: wert.zuruecksetzen,
    lesen: wert.lesen,
  });
  const labels = kalenderLabels(sprache, ansicht);
  const zellen = createMemo(() =>
    kalenderGitter(ansicht().jahr, ansicht().monat, props.min, props.max),
  );

  return (
    <div ref={huelleRef} style={{ "anchor-name": anker }} class={cn("relative", props.class)}>
      <DatumInput
        feld={props}
        wert={wert}
        sprache={sprache()}
        fokussiert={fokussiert()}
        onFokus={setFokussiert}
        onTippen={(text) => kalender.zeige(wert.tippen(text))}
        onClick={() => setzeOffen(true)}
        ref={(el) => {
          inputRef = el;
        }}
      />
      <button
        type="button"
        disabled={props.disabled}
        aria-label={labels.monatTitel()}
        aria-expanded={offen() ? "true" : "false"}
        aria-controls={popoverId}
        class="absolute end-1 top-1/2 -translate-y-1/2 inline-flex size-7 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50"
        onClick={() => setzeOffen(!offen())}
      >
        <Icon icon={Calendar} size={14} />
      </button>
      <KalenderPopover
        id={popoverId}
        anker={anker}
        offen={offen()}
        ref={(el) => {
          popoverRef = el;
        }}
        sprache={sprache()}
        jahr={ansicht().jahr}
        monat={ansicht().monat}
        monatsNamen={labels.monatsNamen()}
        vorTitel={labels.vorTitel()}
        nachTitel={labels.nachTitel()}
        wochentage={labels.wochentage()}
        zellen={zellen()}
        aktuell={wert.aktuell()}
        heute={heuteIso()}
        onSchritt={(delta) => setAnsicht((a) => monatVerschieben(a.jahr, a.monat, delta))}
        onAnsicht={(jahr, monat) => setAnsicht({ jahr, monat })}
        onWaehlen={(tag) => {
          wert.waehlen(tag);
          setzeOffen(false);
          setFokussiert(false);
        }}
      />
    </div>
  );
};
