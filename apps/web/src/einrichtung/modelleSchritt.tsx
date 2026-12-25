import { Button, Checkbox, Icon, Input } from "@soll/ui";
import { Trash2 } from "lucide";
import { createSignal, For, Loading, Show } from "solid-js";
import type { modellRouten } from "../../../server/src/routes/modelle.ts";
import { abfrage, aenderung, daten, listeAendern } from "../abfragen/abfrage.ts";
import { alle, type Daten, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { tageText } from "../abwesenheiten/text.ts";
import { type Antwort, anfrage, api, route } from "../api.ts";
import { halbtageAus } from "../konten/eingabe.ts";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import { Fehler } from "../rahmen/karte.tsx";
import { Fuss, SchrittKopf } from "./geruest.tsx";
import { VORLAGE_NAMEN } from "./namen.ts";
import { VORLAGEN, type Vorlage } from "./vorlagen.ts";
import { centAus, dauerText, euroText, minutenAus, verteilen } from "./werte.ts";
import { ZuschlagFelder, zuschlaegeAus } from "./zuschlagFelder.tsx";

type Modell = Daten<typeof ressourcen.modelle>["modelle"][number];

const VORLAGE_TEXTE: Record<Vorlage["id"], () => string> = {
  vollzeit: m.vorlage_vollzeit_text,
  teilzeit: m.vorlage_teilzeit_text,
  minijob: m.vorlage_minijob_text,
};

const wochenText = (modell: Modell) => {
  const summe = modell.sollMinuten.reduce((a, b) => a + b, 0);
  return summe > 0 ? m.modell_woche({ dauer: dauerText(summe) }) : m.modell_nach_plan();
};

const lohnText = (modell: Modell) =>
  modell.lohnCent === null
    ? m.nicht_hinterlegt()
    : (modell.lohnArt === "monat" ? m.modell_lohn_monat : m.modell_lohn_stunde)({
        betrag: euroText(modell.lohnCent, getLocale()),
      });

const modellBeschreibung = (modell: Modell) =>
  [
    wochenText(modell),
    lohnText(modell),
    ...(modell.urlaubHalbtage === null
      ? []
      : [m.modell_urlaub_tage({ tage: tageText(modell.urlaubHalbtage) })]),
    ...(modell.pausenabzug ? [m.modell_pausenabzug()] : []),
  ].join(" · ");

type Eingabe = Pick<Modell, "name" | "sollMinuten" | "lohnArt" | "lohnCent" | "minijob"> & {
  pausenabzug?: boolean;
  urlaubHalbtage: number | null;
  zuschlagssaetze: NonNullable<ReturnType<typeof zuschlaegeAus>>;
};

/** A new model; the server answers with it as it is stored */
const MODELL_NEU = route<typeof modellRouten, "/", "$post">(PFAD.modelle);

/** What a change to the models changes: the models as loaded (here and on Zeiten) */
const MODELLE_AENDERT = [alle(PFAD.modelle)];

type Feld = "stunden" | "lohn" | "urlaub";
type Fehlstelle = { feld?: Feld; text: string };

/** More days than a year has are a slip; the server refuses them */
const HALBTAGE_MAX = 2 * 366;

/** What the form says as a model, or the field that has to be corrected */
const eingabeAus = (daten: FormData, vorlage: Vorlage): Omit<Eingabe, "name"> | Fehlstelle => {
  // a field the template does not show counts as empty
  const text = (feld: Feld) => String(daten.get(feld) ?? "").trim();
  const minuten = vorlage.wochenMinuten > 0 ? minutenAus(text("stunden")) : 0;
  const lohnCent = text("lohn") === "" ? null : centAus(text("lohn"));
  const urlaubHalbtage = text("urlaub") === "" ? null : halbtageAus(text("urlaub"));
  const zuschlagssaetze = zuschlaegeAus(daten);
  if (minuten === null) return { feld: "stunden", text: m.fehler_stunden() };
  if (lohnCent === null && text("lohn") !== "") return { feld: "lohn", text: m.fehler_betrag() };
  if (
    text("urlaub") !== "" &&
    !(urlaubHalbtage !== null && urlaubHalbtage >= 0 && urlaubHalbtage <= HALBTAGE_MAX)
  )
    return { feld: "urlaub", text: m.fehler_urlaubstage() };
  if (zuschlagssaetze === null) return { text: m.fehler_prozent() };
  return {
    sollMinuten: verteilen(minuten, vorlage.tage),
    lohnArt: vorlage.lohnArt,
    lohnCent,
    minijob: vorlage.minijob,
    pausenabzug: daten.get("pausenabzug") === "on",
    zuschlagssaetze,
    urlaubHalbtage,
  };
};

/** A template: the owner changes only what differs (hours a week, the wage) and takes it */
const VorlageKarte = (props: {
  vorlage: Vorlage;
  anlegen: (eingabe: Eingabe) => Promise<Antwort<Modell>>;
  arbeitet: boolean;
}) => {
  const [fehler, setFehler] = createSignal<Fehlstelle | null>(null);
  const name = () => VORLAGE_NAMEN[props.vorlage.id]();
  /** The message of one field */
  const am = (feld: Feld) => {
    const stelle = fehler();
    return stelle?.feld === feld ? stelle.text : "";
  };
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    const formular = event.currentTarget as HTMLFormElement;
    const eingabe = eingabeAus(new FormData(formular), props.vorlage);
    if ("text" in eingabe) {
      setFehler(eingabe);
      if (eingabe.feld)
        formular.querySelector<HTMLInputElement>(`[name="${eingabe.feld}"]`)?.focus();
      return;
    }
    // a second click while the first is on its way would create the model twice
    if (props.arbeitet) return;
    const antwort = await props.anlegen({ name: name(), ...eingabe });
    setFehler(antwort.ok ? null : { text: m.fehler_speichern() });
  };
  return (
    <form
      aria-label={name()}
      class="flex flex-col gap-3 rounded-lg bg-muted p-3"
      onSubmit={absenden}
    >
      <div class="flex flex-col gap-0.5">
        <span class="font-semibold">{name()}</span>
        <span class="text-muted-foreground">{VORLAGE_TEXTE[props.vorlage.id]()}</span>
      </div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Show when={props.vorlage.wochenMinuten > 0}>
          <Input
            label={m.modell_stunden()}
            hinweis={m.modell_stunden_hinweis()}
            name="stunden"
            inputmode="numeric"
            // `value` would be written again with the message and undo what was typed
            defaultValue={dauerText(props.vorlage.wochenMinuten)}
            required
            fehler={am("stunden")}
          />
        </Show>
        <Input
          label={props.vorlage.lohnArt === "monat" ? m.modell_gehalt() : m.modell_stundenlohn()}
          hinweis={m.modell_lohn_hinweis()}
          name="lohn"
          inputmode="decimal"
          fehler={am("lohn")}
        />
        {/* without fixed days there is no entitlement to compute, whatever stands here */}
        <Show when={props.vorlage.wochenMinuten > 0}>
          <Input
            label={m.modell_urlaub()}
            hinweis={m.modell_urlaub_hinweis()}
            name="urlaub"
            inputmode="decimal"
            fehler={am("urlaub")}
          />
        </Show>
      </div>
      <ZuschlagFelder />
      <Checkbox name="pausenabzug" class="flex items-start gap-2.5 text-[14px]" boxClass="mt-1">
        <span class="flex flex-col gap-0.5">
          <span class="font-medium">{m.modell_pausenabzug()}</span>
          <span class="text-[12px] text-muted-foreground">{m.modell_pausenabzug_hinweis()}</span>
        </span>
      </Checkbox>
      <Fehler text={fehler()?.feld ? "" : (fehler()?.text ?? "")} />
      <Button type="submit" variant="outline" class="self-start" disabled={props.arbeitet}>
        {m.modell_uebernehmen({ name: name() })}
      </Button>
    </form>
  );
};

/** Step 3: working-time models from the templates Vollzeit, Teilzeit and Minijob */
export const ModelleSchritt = (props: {
  nummer: number;
  anzahl: number;
  zurueck?: (() => void) | undefined;
  weiter: () => void;
}) => {
  const modelleAbfrage = abfrage(ressourcen.modelle);
  const modelle = () => daten(modelleAbfrage.data)?.modelle ?? [];
  const [fehler, setFehler] = createSignal("");
  const anlegen = aenderung(
    (eingabe: Eingabe) => anfrage(MODELL_NEU, { body: eingabe }),
    () => MODELLE_AENDERT,
    {
      eintragen: (client, _, neu) =>
        listeAendern(client, ressourcen.modelle(), (vorher) => ({
          modelle: [...(vorher?.modelle ?? []), neu],
        })),
    },
  );
  const entfernen = aenderung(
    (modell: Modell) => api(`/api/v1/arbeitszeit/modelle/${modell.modellId}`, { method: "DELETE" }),
    () => MODELLE_AENDERT,
    {
      eintragen: (client, weg) =>
        listeAendern(client, ressourcen.modelle(), (vorher) => ({
          modelle: (vorher?.modelle ?? []).filter((x) => x.modellId !== weg.modellId),
        })),
    },
  );
  const weg = async (modell: Modell) => {
    const antwort = await entfernen.mutate(modell);
    setFehler(antwort.ok ? "" : m.fehler_entfernen({ name: modell.name }));
  };
  const arbeitet = () => anlegen.isPending;
  // before the list has loaded, it is read as empty, as the page shows it
  const weiter = () =>
    !modelleAbfrage.isPending && modelle().length > 0
      ? props.weiter()
      : setFehler(m.modell_fehlt());
  return (
    <>
      <SchrittKopf id="schritt-titel" titel={m.modelle_titel()} text={m.modelle_text()} />
      <Loading>
        <Show when={modelle().length > 0}>
          <ul
            aria-label={m.modelle_liste()}
            class="flex flex-col divide-y divide-border rounded-lg border border-border"
          >
            <For each={modelle()}>
              {(modell) => (
                <li class="flex items-center justify-between gap-3 px-3 py-2">
                  <span class="flex min-w-0 flex-col">
                    <span class="font-medium">{modell.name}</span>
                    <span class="text-muted-foreground">{modellBeschreibung(modell)}</span>
                  </span>
                  <Button
                    variant="icon"
                    aria-label={m.modell_entfernen({ name: modell.name })}
                    onClick={() => void weg(modell)}
                  >
                    <Icon icon={Trash2} />
                  </Button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Loading>
      <div class="flex flex-col gap-3">
        <For each={VORLAGEN}>
          {(vorlage) => (
            <VorlageKarte
              vorlage={vorlage}
              arbeitet={arbeitet()}
              anlegen={async (eingabe) => {
                const antwort = await anlegen.mutate(eingabe);
                if (antwort.ok) setFehler("");
                return antwort;
              }}
            />
          )}
        </For>
      </div>
      <Fehler text={fehler()} />
      <Fuss
        nummer={props.nummer}
        anzahl={props.anzahl}
        zurueck={props.zurueck}
        weiter={weiter}
        arbeitet={arbeitet()}
      />
    </>
  );
};
