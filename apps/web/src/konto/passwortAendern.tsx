import { Button, Input } from "@soll/ui";
import { createSignal, Show } from "solid-js";
import { api } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { NeuesPasswort } from "./neuesPasswort.tsx";

const FEHLER: Record<string, () => string> = {
  netz: m.fehler_netz,
  zu_viele: m.fehler_zu_viele,
  passwort_falsch: m.passwort_falsch,
};

/** One's own password, with the current one (#208); the server ends the sessions on other devices */
export const PasswortAendern = () => {
  const [fehler, setFehler] = createSignal("");
  const [geaendert, setGeaendert] = createSignal(false);
  const [laeuft, setLaeuft] = createSignal(false);
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    if (laeuft()) return;
    const form = event.currentTarget as HTMLFormElement;
    const daten = new FormData(form);
    setLaeuft(true);
    setGeaendert(false);
    setFehler("");
    const antwort = await api("/api/v1/konto/passwort", {
      body: { bisher: String(daten.get("bisher")), neu: String(daten.get("passwort")) },
    });
    setLaeuft(false);
    if (!antwort.ok) return setFehler((FEHLER[antwort.fehler] ?? m.fehler_speichern)());
    form.reset();
    setGeaendert(true);
  };
  return (
    <form
      aria-label={m.passwort_aendern()}
      class="flex max-w-sm flex-col gap-3"
      onSubmit={absenden}
    >
      <h3 class="font-medium">{m.passwort_aendern()}</h3>
      <Input
        label={m.passwort_bisher()}
        name="bisher"
        type="password"
        autocomplete="current-password"
        required
        maxlength={128}
      />
      <NeuesPasswort />
      <Fehler text={fehler()} />
      <Show when={geaendert()}>
        <p role="status">{m.passwort_geaendert()}</p>
      </Show>
      <Button type="submit" variant="outline" class="self-start" disabled={laeuft()}>
        {m.passwort_aendern()}
      </Button>
    </form>
  );
};
