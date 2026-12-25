import type { JSX } from "@solidjs/web";
import { Button, Icon } from "@soll/ui";
import { Clock, type IconNode, Palmtree } from "lucide";
import { createSignal, createUniqueId, For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { tageText, tagText } from "../abwesenheiten/text.ts";
import { feld } from "../einrichtung/stil.ts";
import { saldoText } from "../monat/zeilen.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { personText } from "../zeiten/personText.ts";
import type { Person } from "../zeiten/typen.ts";
import { AnpassungDialog, HinweisDialog } from "./dialoge.tsx";
import { anpassungText, befundZeilen, fehltText, hinweisText, lueckeText } from "./text.ts";
import type { Konten as KontenDaten, Urlaub } from "./typen.ts";
import { UeberstundenChart } from "./ueberstundenChart.tsx";

const WERT_TON = {
  default: "text-foreground",
  success: "text-success",
  danger: "text-danger",
} as const;

export const Wert = (props: {
  name: string;
  icon?: IconNode;
  ton?: keyof typeof WERT_TON;
  mono?: boolean;
  /** Optional 0..100 fill bar rendered aria-hidden inside <dd> (keeps dd text exact) */
  fortschritt?: number | null;
  /** Why there is no value and what to do about it, in small below it */
  hinweis?: string | null;
  children: JSX.Element;
}) => (
  <div class="flex h-full flex-col gap-1.5 rounded-xl border border-border bg-background p-4">
    <dt class="flex min-h-6 items-center gap-1.5 text-[12px] text-muted-foreground">
      <Show when={props.icon}>
        {(ic) => <Icon icon={ic()} class="size-3.5 shrink-0 text-muted-foreground" />}
      </Show>
      <span>{props.name}</span>
    </dt>
    <dd
      class={`flex flex-1 flex-col justify-between gap-2 font-semibold text-[20px] tabular-nums leading-snug ${
        props.mono ? "font-mono" : ""
      } ${WERT_TON[props.ton ?? "default"]}`}
      dir={props.mono ? "ltr" : undefined}
    >
      <span>{props.children}</span>
      <Show when={props.hinweis}>
        <span class="font-normal text-[12px] text-muted-foreground">{props.hinweis}</span>
      </Show>
      <Show when={props.fortschritt !== undefined && props.fortschritt !== null}>
        <div aria-hidden="true" class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${Math.max(0, Math.min(100, props.fortschritt ?? 0))}%` }}
          />
        </div>
      </Show>
    </dd>
  </div>
);

const urlaubFortschritt = (u: Urlaub): number | null => {
  if (!u.ok) return null;
  const toepfe = "toepfe" in u ? u.toepfe : [];
  const gesamt = toepfe.reduce((s, t) => s + t.anspruchHalbtage, 0);
  if (gesamt > 0) return Math.round((u.restHalbtage / gesamt) * 100);
  const basis = u.restHalbtage + u.geplantHalbtage;
  return basis > 0 ? Math.round((u.restHalbtage / basis) * 100) : null;
};

/** Leave left with its years and when each expires, and the overtime (R-23, S-208) */
const Stand = (props: { k: KontenDaten; zusatz?: JSX.Element }) => {
  const urlaub = () => props.k.urlaub;
  const ueber = () => props.k.ueberstunden;
  const zeilen = () => {
    const u = urlaub();
    if (!u.ok) return [];
    return befundZeilen("befunde" in u ? u.befunde : []);
  };
  const ueberTon = (): keyof typeof WERT_TON => {
    const u = ueber();
    if (!u.ok || u.saldoMinuten === 0) return "default";
    return u.saldoMinuten > 0 ? "success" : "danger";
  };
  return (
    <>
      <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Wert
          name={m.konten_resturlaub()}
          icon={Palmtree}
          fortschritt={urlaubFortschritt(urlaub())}
          hinweis={(() => {
            const u = urlaub();
            return u.ok ? null : fehltText(u, props.k.rechte.pflegen);
          })()}
        >
          {(() => {
            const u = urlaub();
            if (!u.ok) return lueckeText(u);
            return u.geplantHalbtage > 0
              ? m.konten_rest_geplant({
                  rest: tageText(u.restHalbtage),
                  geplant: tageText(u.geplantHalbtage),
                })
              : tageText(u.restHalbtage);
          })()}
        </Wert>
        <Wert name={m.konten_ueberstunden()} icon={Clock} ton={ueberTon()} mono={ueber().ok}>
          {(() => {
            const u = ueber();
            return u.ok ? saldoText(u.saldoMinuten) : lueckeText(u);
          })()}
        </Wert>
        {props.zusatz}
      </dl>
      <Show when={ueber().ok}>
        <UeberstundenChart
          verlauf={(() => {
            const u = ueber();
            return u.ok && "verlauf" in u ? u.verlauf : undefined;
          })()}
        />
      </Show>
      <Show when={zeilen().length > 0}>
        <ul class="flex flex-col gap-1">
          <For each={zeilen()}>
            {(zeile) => <li class={zeile.warnung ? "text-warning" : ""}>{zeile.text}</li>}
          </For>
        </ul>
      </Show>
      <Show when={props.k.ueberstunden.ok && props.k.ueberstunden.luecken.length > 0}>
        <p class="text-muted-foreground">
          {m.konten_luecken({
            monate: props.k.ueberstunden.ok ? props.k.ueberstunden.luecken.join(", ") : "",
          })}
        </p>
      </Show>
    </>
  );
};

/** The notices on leave expiring and the changes by hand, as the person sees them too */
const Verlauf = (props: { k: KontenDaten }) => (
  <>
    <Show when={props.k.hinweise.length > 0}>
      <h2 class="font-medium">{m.konten_hinweise_titel()}</h2>
      <ul class="flex flex-col gap-1">
        <For each={props.k.hinweise}>
          {(h) => (
            <li>
              {m.konten_hinweis_zeile({
                datum: tagText(h.tag, true),
                inhalt: hinweisText(h.inhalt),
              })}
            </li>
          )}
        </For>
      </ul>
    </Show>
    <Show when={props.k.anpassungen.length > 0}>
      <h2 class="font-medium">{m.konten_anpassungen_titel()}</h2>
      <ul class="flex flex-col gap-1">
        <For each={props.k.anpassungen}>{(a) => <li>{anpassungText(a)}</li>}</For>
      </ul>
    </Show>
  </>
);

/** The owner records the notice and changes the accounts by hand (konten:pflegen) */
const Pflege = (props: { k: KontenDaten; onMeldung: (text: string) => void }) => {
  const [dialog, setDialog] = createSignal<"hinweis" | "anpassung" | null>(null);
  return (
    <>
      <div class="flex flex-wrap gap-2">
        <Button
          variant="outline"
          class="h-auto! min-h-11 md:min-h-9 max-w-full whitespace-normal! py-1.5"
          onClick={() => setDialog("hinweis")}
        >
          {m.konten_hinweis_geben()}
        </Button>
        <Button variant="outline" onClick={() => setDialog("anpassung")}>
          {m.konten_anpassen()}
        </Button>
      </div>
      <Show when={dialog() === "hinweis"}>
        <HinweisDialog
          k={props.k}
          onSchliessen={() => setDialog(null)}
          onGespeichert={() => props.onMeldung(m.konten_hinweis_gespeichert())}
        />
      </Show>
      <Show when={dialog() === "anpassung"}>
        <AnpassungDialog
          k={props.k}
          onSchliessen={() => setDialog(null)}
          onGespeichert={() => props.onMeldung(m.konten_anpassung_gespeichert())}
        />
      </Show>
    </>
  );
};

/** Whose accounts: the person, for whoever may see others' times */
const PersonWahl = (props: {
  personen: Person[];
  nutzerId: string | undefined;
  onPerson: (nutzerId: string) => void;
}) => {
  const id = createUniqueId();
  return (
    <div class="flex min-w-52 max-w-xs flex-col gap-1.5">
      <label for={id} class="font-medium text-[12px] text-muted-foreground">
        {m.konten_person()}
      </label>
      <select
        id={id}
        class={feld}
        value={props.nutzerId ?? ""}
        onChange={(event) => props.onPerson(event.currentTarget.value)}
      >
        <For each={props.personen}>
          {(person) => <option value={person.nutzerId}>{personText(person)}</option>}
        </For>
      </select>
    </div>
  );
};

/**
 * The accounts in the app (S-402): leave left with carry-over and expiry, overtime + monthly trend
 * chart, the notices on leave expiring and the changes by hand. Whoever sees all times picks a
 * person; there is no list of everyone's balances (BetrVG § 87 Abs. 1 Nr. 6).
 */
export const Konten = (props: {
  ich: string;
  personen: Person[];
  /** the counter of Kind krank, shown with one's own accounts */
  zusatz?: JSX.Element;
}) => {
  const [nutzerId, setNutzerId] = createSignal<string | undefined>(undefined);
  const [meldung, setMeldung] = createSignal("");
  const konten = abfrage(() => ressourcen.konten({ nutzerId: nutzerId() }));
  const k = () => daten(konten.data);
  const waehlen = (id: string) => {
    setMeldung("");
    setNutzerId(id === props.ich ? undefined : id);
  };
  return (
    <section aria-label={m.konten_titel()} class="flex flex-col gap-4">
      <Loading>
        <Fehler text={konten.data.ok ? "" : m.laden_fehler()} />
        <Show when={k()}>
          {(stand) => (
            <>
              <Show when={props.personen.length > 0 || stand().rechte.pflegen}>
                <div class="flex flex-wrap items-end justify-between gap-3">
                  <Show when={props.personen.length > 0}>
                    <PersonWahl
                      personen={props.personen}
                      nutzerId={nutzerId() ?? props.ich}
                      onPerson={waehlen}
                    />
                  </Show>
                  <Show when={stand().rechte.pflegen}>
                    <Pflege k={stand()} onMeldung={setMeldung} />
                  </Show>
                </div>
              </Show>
              <Stand
                k={stand()}
                zusatz={<Show when={stand().nutzerId === props.ich}>{props.zusatz}</Show>}
              />
              <Verlauf k={stand()} />
            </>
          )}
        </Show>
      </Loading>
      <Show when={meldung()}>
        <p role="status">{meldung()}</p>
      </Show>
    </section>
  );
};
