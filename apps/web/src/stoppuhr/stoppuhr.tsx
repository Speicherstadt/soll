import { istTag, tagInBerlin } from "@soll/arbeitszeit";
import { Button, Dialog, Icon } from "@soll/ui";
import { useQueryClient } from "@tanstack/solid-query";
import { CircleAlert, Plus } from "lucide";
import { createMemo, createSignal, createUniqueId, Loading, latest, Show } from "solid-js";
import { abfrage } from "../abfragen/abfrage.ts";
import { alle, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { BeiWechsel } from "../rahmen/beiWechsel.tsx";
import { DatePicker } from "../rahmen/datePicker.tsx";
import { mitFokus } from "../rahmen/fokus.ts";
import { Fehler } from "../rahmen/karte.tsx";
import { beginnVorschlag } from "./dauer.ts";
import { type BuchungBearbeiten, BuchungDialog } from "./dialog.tsx";
import { LaufendKarte, Wechsel } from "./laufend.tsx";
import { BuchungListe } from "./liste.tsx";
import { type StoppuhrQuelle, stoppuhrAktionen, stoppuhrQuelle } from "./quelle.ts";
import { stoppuhrSteuern } from "./steuern.ts";
import { wahlText } from "./text.ts";
import type { Buchung, StoppuhrTag } from "./typen.ts";
import { wochenSpanne } from "./woche.ts";
import { WochenKarte, WochenPlatz } from "./wochenKarte.tsx";

/** More project time than stamped working time on the day: a hint with both sums, never a block */
const HinweisKarte = (props: { tag: StoppuhrTag }) => (
  <Show when={props.tag.hinweis}>
    {(hinweis) => (
      <div role="status" class="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2">
        <Icon icon={CircleAlert} class="mt-0.5 shrink-0 text-warning" />
        <span class="flex flex-col">
          <span class="font-medium">{m.stoppuhr_hinweis_titel()}</span>
          <span class="text-[12px] text-muted-foreground">
            {`${m.befund_hinweis()} · ${m.stoppuhr_hinweis_text({
              gebucht: dauerText(hinweis().gebuchtMinuten),
              gestempelt: dauerText(hinweis().gestempeltMinuten),
              ueber: dauerText(hinweis().ueberMinuten),
            })}`}
          </span>
        </span>
      </div>
    )}
  </Show>
);

/** The sums of the day on screen; none, in the same height, for a day that did not load */
const summeText = (tag: StoppuhrTag | null) =>
  tag === null
    ? "\u00A0"
    : tag.gestempeltMinuten === null
      ? m.stoppuhr_summe({ gebucht: dauerText(tag.gebuchtMinuten) })
      : m.stoppuhr_summe_gestempelt({
          gebucht: dauerText(tag.gebuchtMinuten),
          gestempelt: dauerText(tag.gestempeltMinuten),
        });

const BuchungLoeschenDialog = (props: {
  ziel: Buchung | null;
  quelle: StoppuhrQuelle;
  arbeitet: boolean;
  onAbbrechen: () => void;
  onBestaetigen: (buchungId: string) => void;
}) => (
  <Dialog
    offen={props.ziel !== null}
    titel={m.buchung_loeschen_titel()}
    onSchliessen={props.onAbbrechen}
    aktionen={
      <>
        <Button variant="outline" onClick={props.onAbbrechen}>
          {m.abbrechen()}
        </Button>
        <Button
          variant="outline"
          class="text-danger"
          disabled={props.arbeitet}
          onClick={() => {
            if (props.ziel) props.onBestaetigen(props.ziel.buchungId);
          }}
        >
          {m.buchung_loeschen_knopf()}
        </Button>
      </>
    }
  >
    <Show when={props.ziel}>
      {(ziel) => (
        <p class="text-muted-foreground">
          {m.buchung_loeschen_text({
            name: wahlText(props.quelle.projekte(), props.quelle.taetigkeiten(), ziel()),
          })}
        </p>
      )}
    </Show>
  </Dialog>
);

/**
 * The day to look at with its bookings, the hint, changes and the offer to book its gaps; a day that
 * does not load says so below its date, never beside another day's bookings
 */
const TagBuchungen = (props: {
  quelle: StoppuhrQuelle;
  tag: string;
  onTag: (tag: string) => void;
  onBearbeiten: (bearbeiten: BuchungBearbeiten) => void;
  onEntfernen: (buchung: Buchung) => void;
}) => {
  const id = createUniqueId();
  return (
    <div class="flex flex-col gap-4 border-border border-t pt-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex flex-col gap-1.5">
          <label for={id} class="font-medium text-[13px]">
            {m.stoppuhr_tag()}
          </label>
          <DatePicker
            id={id}
            value={props.tag}
            onValue={(wert) => {
              // cleared: today; half typed: nothing yet
              if (wert === "" || istTag(wert)) props.onTag(wert);
            }}
          />
        </div>
      </div>
      <Show when={props.quelle.ansicht()} fallback={<Fehler text={m.laden_fehler()} />}>
        {(ansicht) => (
          <>
            <HinweisKarte tag={ansicht()} />
            <Show
              when={ansicht().buchungen.length + (ansicht().luecken?.length ?? 0) > 0}
              fallback={<p class="text-muted-foreground">{m.stoppuhr_leer()}</p>}
            >
              <BuchungListe
                quelle={props.quelle}
                buchungen={ansicht().buchungen}
                luecken={ansicht().luecken ?? []}
                mitSchicht={ansicht().gestempeltMinuten !== null}
                onAendern={(buchung) => props.onBearbeiten({ modus: "aendern", buchung })}
                onEntfernen={(buchung) => props.onEntfernen(buchung)}
                onBuchen={(luecke) => props.onBearbeiten({ modus: "luecke", luecke })}
              />
            </Show>
          </>
        )}
      </Show>
    </div>
  );
};

/** Adds a booking by hand; disabled until the stopwatch is loaded, a press before would be lost */
const NachtragenKnopf = (props: { disabled: boolean; onClick?: () => void }) => (
  <Button
    variant="outline"
    class="min-h-11 px-3 text-[13px] md:h-8 md:min-h-8"
    disabled={props.disabled}
    onClick={() => props.onClick?.()}
  >
    <Icon icon={Plus} size={14} />
    {m.buchung_nachtragen()}
  </Button>
);

/**
 * The stopwatch (S-602) on Heute: the running booking with Stoppen, the switch in one tap, and the
 * bookings of a day with their sums, the hint, changes and bookings by hand. `mitWoche` adds the
 * running week (#143), for Heute without working time.
 */
export const Stoppuhr = (props: { mitWoche?: boolean }) => {
  const id = createUniqueId();
  const [tag, setTag] = createSignal<string | undefined>(undefined);
  const [bearbeiten, setBearbeiten] = createSignal<BuchungBearbeiten | null>(null);
  const [loeschen, setLoeschen] = createSignal<Buchung | null>(null);
  const quelle = stoppuhrQuelle(tag);
  const client = useQueryClient();
  const heuteVorab = createMemo(() => tagInBerlin(quelle.jetztVorab()));
  // asked for beside the stopwatch, not after it
  const woche = abfrage(() =>
    props.mitWoche ? ressourcen.auswertung(wochenSpanne(heuteVorab())) : null,
  );
  // today chosen is no choice: a page left open goes on with the new day after midnight
  const waehlen = (wert: string) => {
    const heute = tagInBerlin(quelle.jetzt());
    const folgt = wert === heute && quelle.aktuell()?.tag === heute;
    setTag(folgt ? undefined : wert || undefined);
  };
  const neuerTag = () => void client.invalidateQueries({ queryKey: alle(PFAD.stoppuhr) });
  const aktionen = stoppuhrAktionen();
  const { fehler, haelt, leeren, nach, starten, stoppen } = stoppuhrSteuern(aktionen);
  const nachtragen = () => {
    const tagNeu = latest(tag) ?? tagInBerlin(quelle.jetzt());
    const geladen = quelle.ansicht();
    setBearbeiten({
      modus: "nachtragen",
      tag: tagNeu,
      // only the day on screen proposes a begin: another one may still be loading
      beginn: geladen?.tag === tagNeu ? beginnVorschlag(tagNeu, geladen.buchungen) : "",
    });
  };
  return (
    <section
      aria-labelledby={`${id}-titel`}
      class="flex h-full min-w-0 flex-col gap-5 rounded-xl border border-border bg-background p-6"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-titel`} class="font-semibold text-[16px] leading-6">
          {m.stoppuhr_titel()}
        </h2>
        <Loading fallback={<NachtragenKnopf disabled />}>
          <NachtragenKnopf disabled={!quelle.geladen()} onClick={nachtragen} />
        </Loading>
      </div>
      <Loading>
        <Show
          when={quelle.aktuell()}
          fallback={<Fehler text={quelle.fehler() ? m.laden_fehler() : ""} />}
        >
          {(aktuell) => (
            <>
              <LaufendKarte
                quelle={quelle}
                laufend={aktuell().laufend}
                gebuchtMinuten={quelle.ansicht()?.gebuchtMinuten ?? 0}
                gestempeltMinuten={quelle.ansicht()?.gestempeltMinuten ?? null}
                summe={summeText(quelle.ansicht())}
                arbeitet={aktionen.arbeitet()}
                onStoppen={() => mitFokus(stoppen, () => document.getElementById(`${id}-start`))}
                onNotiz={(buchungId, notiz) => nach(aktionen.notizAendern(buchungId, notiz))}
              />
              <Wechsel
                startId={`${id}-start`}
                quelle={quelle}
                zuletzt={aktuell().zuletzt}
                laufend={aktuell().laufend}
                arbeitet={haelt()}
                onStarten={(wahl, notiz) => starten(aktuell().laufend, wahl, notiz)}
              />
              <BeiWechsel wert={aktuell().laufend?.buchungId ?? ""} onWechsel={leeren} />
              <Fehler text={fehler()} />
              <Show when={props.mitWoche}>
                <Loading fallback={<WochenPlatz />}>
                  <WochenKarte
                    auswertung={woche.data}
                    aktuell={aktuell()}
                    gewaehlt={tag() ?? aktuell().tag}
                    onTag={waehlen}
                  />
                </Loading>
              </Show>
              <TagBuchungen
                quelle={quelle}
                tag={tag() ?? aktuell().tag}
                onTag={waehlen}
                onBearbeiten={setBearbeiten}
                onEntfernen={setLoeschen}
              />
              <BeiWechsel wert={tagInBerlin(quelle.jetzt())} onWechsel={neuerTag} />
            </>
          )}
        </Show>
      </Loading>
      <Show when={bearbeiten()}>
        {(aktuell) => (
          <BuchungDialog
            bearbeiten={aktuell()}
            quelle={quelle}
            aktionen={aktionen}
            onSchliessen={() => setBearbeiten(null)}
          />
        )}
      </Show>
      <BuchungLoeschenDialog
        ziel={loeschen()}
        quelle={quelle}
        arbeitet={aktionen.arbeitet()}
        onAbbrechen={() => setLoeschen(null)}
        onBestaetigen={(buchungId) => {
          setLoeschen(null);
          void nach(aktionen.entfernen(buchungId));
        }}
      />
    </section>
  );
};
