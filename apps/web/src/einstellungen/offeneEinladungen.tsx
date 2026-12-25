import { Button, Dialog } from "@soll/ui";
import { createSignal, For, Loading, Show } from "solid-js";
import { abfrage, daten, schreiben } from "../abfragen/abfrage.ts";
import { alle, type Daten, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { api } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { zeitpunktText } from "../zeiten/text.ts";
import { fehlerText, rollenText } from "./personenText.ts";

type Offene = Daten<typeof ressourcen.einladungen>["einladungen"][number];

/** Asks before an invitation is revoked: its link cannot be brought back */
const WiderrufDialog = (props: {
  einladung: Offene;
  onWiderrufen: () => void;
  laeuft: boolean;
  onSchliessen: () => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  return (
    <Dialog
      offen={offen()}
      titel={m.einladung_widerrufen_fuer({ name: props.einladung.name })}
      onSchliessen={props.onSchliessen}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button disabled={props.laeuft} onClick={props.onWiderrufen}>
            {m.einladung_widerrufen()}
          </Button>
        </>
      }
    >
      <p>{m.einladung_widerrufen_text({ name: props.einladung.name })}</p>
    </Dialog>
  );
};

/**
 * Who is invited and has not accepted yet: role, until when and by whom, to revoke (#180). The link
 * itself was shown once and is not here: the server keeps only its hash
 */
export const OffeneEinladungen = (props: { onWiderrufen: (einladungId: string) => void }) => {
  const abgefragt = abfrage(ressourcen.einladungen);
  const offene = () => daten(abgefragt.data)?.einladungen ?? [];
  const [gewaehlt, setGewaehlt] = createSignal<Offene | null>(null);
  const [fehler, setFehler] = createSignal("");
  // refused because it was accepted meanwhile: both lists have changed all the same
  const senden = schreiben(() => [alle(PFAD.einladungen), alle(PFAD.mitglieder)], { immer: true });
  const widerrufen = async ({ einladungId, name }: Offene) => {
    const antwort = await senden.mutate(() =>
      api(`${PFAD.einladungen}/${einladungId}`, { method: "DELETE" }),
    );
    setGewaehlt(null);
    setFehler(antwort.ok ? "" : fehlerText(antwort.fehler, name));
    if (antwort.ok) props.onWiderrufen(einladungId);
  };
  return (
    <Loading>
      <Show when={offene().length > 0 || fehler() || !abgefragt.data.ok}>
        <h3 class="mt-2 font-semibold">{m.einladungen_offene_titel()}</h3>
      </Show>
      <Fehler text={fehler() || (abgefragt.data.ok ? "" : m.laden_fehler())} />
      <Show when={offene().length > 0}>
        <ul
          aria-label={m.einladungen_offene_titel()}
          class="flex flex-col divide-y divide-border rounded-lg border border-border"
        >
          <For each={offene()} keyed={(einladung) => einladung.einladungId}>
            {(einladung) => (
              <li class="flex flex-wrap items-center gap-2 px-3 py-2">
                <div class="me-auto flex flex-col">
                  <span>{einladung().name}</span>
                  <span class="text-[12px] text-muted-foreground">
                    {m.einladung_offen_info({
                      rolle: rollenText(einladung().rolle),
                      bis: zeitpunktText(einladung().gueltigBis),
                      von: einladung().von,
                    })}
                  </span>
                </div>
                <Show when={einladung().widerrufbar}>
                  <Button
                    variant="outline"
                    aria-label={m.einladung_widerrufen_fuer({ name: einladung().name })}
                    onClick={() => setGewaehlt(einladung())}
                  >
                    {m.einladung_widerrufen()}
                  </Button>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show when={gewaehlt()}>
        {(einladung) => (
          <WiderrufDialog
            einladung={einladung()}
            laeuft={senden.isPending}
            onWiderrufen={() => void widerrufen(einladung())}
            onSchliessen={() => setGewaehlt(null)}
          />
        )}
      </Show>
    </Loading>
  );
};
