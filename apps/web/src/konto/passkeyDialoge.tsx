import { Button, Dialog, Input } from "@soll/ui";
import { createSignal, Show } from "solid-js";
import { aenderung } from "../abfragen/abfrage.ts";
import { alle, type Daten, PFAD, type ressourcen } from "../abfragen/schluessel.ts";
import { type Antwort, api } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { type Grund, schluesselAnlegen } from "./webauthn.ts";

export type Passkey = Daten<typeof ressourcen.passkeys>["passkeys"][number];

const AENDERT = () => [alle(PFAD.passkeys)];
/** As long as the server takes (auth/passkeys.ts) */
const NAME_MAX = 60;

const FEHLER: Record<string, () => string> = {
  netz: m.fehler_netz,
  zu_viele: m.fehler_zu_viele,
  passwort_falsch: m.passkey_passwort_falsch,
  vorhanden: m.passkey_vorhanden,
  adresse: m.passkey_adresse,
};
const fehlerText = (grund: string) => (FEHLER[grund] ?? m.passkey_fehler)();

const abgelehnt = (grund: Grund): Antwort<unknown> => ({ ok: false, status: 0, fehler: grund });

/** The password opens the ceremony at the server, the device makes the key, the server stores it */
const anlegen = async (angaben: { name: string; passwort: string }): Promise<Antwort<unknown>> => {
  const optionen = await api(`${PFAD.passkeys}/optionen`, { body: { passwort: angaben.passwort } });
  if (!optionen.ok) return optionen;
  const ausgang = await schluesselAnlegen(optionen.daten);
  if (!ausgang.ok) return abgelehnt(ausgang.grund);
  return api("/api/auth/passkey/verify-registration", {
    body: { name: angaben.name, response: ausgang.antwort },
  });
};

const NameFeld = (props: { wert?: string }) => (
  <Input
    label={m.passkey_name()}
    hinweis={m.passkey_name_hinweis()}
    name="name"
    autocomplete="off"
    defaultValue={props.wert ?? ""}
    required
    maxlength={NAME_MAX}
    pattern=".*\S.*"
  />
);

const Knoepfe = (props: { text: string; laeuft: boolean; onAbbrechen: () => void }) => (
  <div class="flex flex-wrap justify-end gap-2">
    <Button variant="outline" onClick={() => props.onAbbrechen()}>
      {m.abbrechen()}
    </Button>
    <Button type="submit" disabled={props.laeuft}>
      {props.text}
    </Button>
  </div>
);

export const AnlegenDialog = (props: {
  onSchliessen: () => void;
  onAngelegt: (name: string) => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  const [fehler, setFehler] = createSignal("");
  const [abgebrochen, setAbgebrochen] = createSignal(false);
  const senden = aenderung(anlegen, AENDERT);
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    const daten = new FormData(event.currentTarget as HTMLFormElement);
    const name = String(daten.get("name")).trim();
    setFehler("");
    setAbgebrochen(false);
    const antwort = await senden.mutate({ name, passwort: String(daten.get("passwort")) });
    if (!antwort.ok) {
      // closing the browser's window is a decision, not an error
      if (antwort.fehler === "abgebrochen") return setAbgebrochen(true);
      return setFehler(fehlerText(antwort.fehler));
    }
    props.onAngelegt(name);
    setOffen(false);
  };
  return (
    <Dialog offen={offen()} titel={m.passkey_anlegen()} onSchliessen={props.onSchliessen}>
      <form aria-label={m.passkey_anlegen()} class="flex flex-col gap-3" onSubmit={absenden}>
        <NameFeld />
        <Input
          label={m.passkey_passwort()}
          hinweis={m.passkey_passwort_hinweis()}
          name="passwort"
          type="password"
          autocomplete="current-password"
          required
          maxlength={128}
        />
        <Fehler text={fehler()} />
        <Show when={abgebrochen()}>
          <p role="status">{m.passkey_abgebrochen()}</p>
        </Show>
        <Knoepfe
          text={m.passkey_anlegen()}
          laeuft={senden.isPending}
          onAbbrechen={() => setOffen(false)}
        />
      </form>
    </Dialog>
  );
};

type EinerProps = { passkey: Passkey; name: string; onSchliessen: () => void };
const pfad = (passkey: Passkey) => `${PFAD.passkeys}/${encodeURIComponent(passkey.passkeyId)}`;

export const UmbenennenDialog = (props: EinerProps) => {
  const [offen, setOffen] = createSignal(true);
  const [fehler, setFehler] = createSignal("");
  const senden = aenderung(
    (name: string) => api(pfad(props.passkey), { method: "PATCH", body: { name } }),
    AENDERT,
  );
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    const daten = new FormData(event.currentTarget as HTMLFormElement);
    const antwort = await senden.mutate(String(daten.get("name")).trim());
    if (!antwort.ok) return setFehler(m.fehler_speichern());
    setOffen(false);
  };
  return (
    <Dialog offen={offen()} titel={m.passkey_umbenennen()} onSchliessen={props.onSchliessen}>
      <form aria-label={m.passkey_umbenennen()} class="flex flex-col gap-3" onSubmit={absenden}>
        <NameFeld wert={props.name} />
        <Fehler text={fehler()} />
        <Knoepfe
          text={m.plan_speichern()}
          laeuft={senden.isPending}
          onAbbrechen={() => setOffen(false)}
        />
      </form>
    </Dialog>
  );
};

/** Asks first: what removing one does, and what it does not */
export const EntfernenDialog = (props: EinerProps & { onEntfernt: (name: string) => void }) => {
  const [offen, setOffen] = createSignal(true);
  const [fehler, setFehler] = createSignal("");
  const senden = aenderung((passkey: Passkey) => api(pfad(passkey), { method: "DELETE" }), AENDERT);
  const entfernen = async () => {
    const { name } = props;
    const antwort = await senden.mutate(props.passkey);
    if (!antwort.ok) return setFehler(fehlerText(antwort.fehler));
    setOffen(false);
    props.onEntfernt(name);
  };
  return (
    <Dialog
      offen={offen()}
      titel={m.passkey_entfernen()}
      onSchliessen={props.onSchliessen}
      aktionen={
        <>
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button disabled={senden.isPending} onClick={entfernen}>
            {m.passkey_entfernen()}
          </Button>
        </>
      }
    >
      <p class="break-words">{m.passkey_entfernen_text({ name: props.name })}</p>
      <Fehler text={fehler()} />
    </Dialog>
  );
};
