import { Button } from "@soll/ui";
import { createSignal, Show } from "solid-js";
import { api } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { passkeysMoeglich, schluesselBenutzen } from "./webauthn.ts";

const FEHLER: Record<string, () => string> = {
  netz: m.fehler_netz,
  zu_viele: m.fehler_zu_viele,
  adresse: m.passkey_adresse,
  PASSKEY_NOT_FOUND: m.anmelden_passkey_unbekannt,
  AUSGESCHIEDEN: m.anmelden_ausgeschieden,
};

/** Signs in with a passkey; null when it worked, else why not */
const anmelden = async (): Promise<string | null> => {
  const optionen = await api("/api/auth/passkey/generate-authenticate-options");
  const schluessel = optionen.ok ? await schluesselBenutzen(optionen.daten) : null;
  if (schluessel?.ok === false) return schluessel.grund;
  const antwort = schluessel
    ? await api("/api/auth/passkey/verify-authentication", {
        body: { response: schluessel.antwort },
      })
    : optionen;
  if (antwort.ok) return null;
  return antwort.status === 429 ? "zu_viele" : antwort.fehler;
};

/** Beside username and password on the sign-in page (#211); nothing where the browser knows none */
export const PasskeyAnmelden = (props: { onAngemeldet: () => Promise<void> }) => {
  const [grund, setGrund] = createSignal("");
  const [laeuft, setLaeuft] = createSignal(false);
  const starten = async () => {
    if (laeuft()) return;
    setLaeuft(true);
    setGrund("");
    try {
      const fehler = await anmelden();
      if (fehler) return setGrund(fehler);
      await props.onAngemeldet();
    } finally {
      setLaeuft(false);
    }
  };
  const fehler = () =>
    grund() && grund() !== "abgebrochen" ? (FEHLER[grund()] ?? m.passkey_fehler)() : "";
  return (
    <Show when={passkeysMoeglich()}>
      <div class="flex flex-col gap-3">
        <Button variant="outline" size="lg" disabled={laeuft()} onClick={starten}>
          {m.anmelden_passkey()}
        </Button>
        <Fehler text={fehler()} />
        <Show when={grund() === "abgebrochen"}>
          <p role="status">{m.anmelden_passkey_abgebrochen()}</p>
        </Show>
      </div>
    </Show>
  );
};
