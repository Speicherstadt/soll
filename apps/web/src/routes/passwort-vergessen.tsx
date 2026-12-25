import { Button, Input } from "@soll/ui";
import { createFileRoute, Link } from "@tanstack/solid-router";
import { createSignal, Show } from "solid-js";
import type { anmeldungRouten } from "../../../server/src/routes/anmeldung.ts";
import { anfrage, api, route } from "../api.ts";
import { m } from "../paraglide/messages.js";
import { Fehler, KartenSeite } from "../rahmen/karte.tsx";

const ANMELDUNG = route<typeof anmeldungRouten, "/">("/api/v1/anmeldung");

const FEHLER: Record<string, () => string> = {
  netz: m.fehler_netz,
  zu_viele: m.fehler_zu_viele,
};

/** Asks for a link by mail; the answer never says whether there is an account */
const PerMail = () => {
  const [fehler, setFehler] = createSignal("");
  const [gesendet, setGesendet] = createSignal(false);
  const [laeuft, setLaeuft] = createSignal(false);
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    if (laeuft()) return;
    setLaeuft(true);
    setFehler("");
    const daten = new FormData(event.currentTarget as HTMLFormElement);
    const antwort = await api("/api/v1/passwort-vergessen", {
      body: { email: String(daten.get("email")).trim() },
    });
    setLaeuft(false);
    if (!antwort.ok) return setFehler((FEHLER[antwort.fehler] ?? m.vergessen_fehler)());
    setGesendet(true);
  };
  return (
    <Show when={!gesendet()} fallback={<p role="status">{m.vergessen_gesendet()}</p>}>
      <p>{m.vergessen_text()}</p>
      <form class="flex flex-col gap-4" onSubmit={absenden}>
        <Input
          label={m.registrieren_email()}
          name="email"
          type="email"
          autocomplete="email"
          spellcheck="false"
          autocapitalize="off"
          required
        />
        <Fehler text={fehler()} />
        <Button type="submit" size="lg" disabled={laeuft()}>
          {m.vergessen_knopf()}
        </Button>
      </form>
    </Show>
  );
};

/** "Forgot password" (#208): by mail where the server sends any, otherwise who can help */
const Vergessen = () => {
  const daten = Route.useLoaderData();
  const mail = () => {
    const antwort = daten();
    return antwort.ok && antwort.daten.mail;
  };
  return (
    <KartenSeite titel={m.vergessen_titel()}>
      <Show when={mail()}>
        <PerMail />
      </Show>
      <p class={mail() ? "text-muted-foreground" : ""}>{m.vergessen_inhaber()}</p>
      <p class="text-muted-foreground">{m.vergessen_betreiber()}</p>
      <p>
        <Link to="/anmelden" class="font-medium text-foreground underline underline-offset-2">
          {m.vergessen_zurueck()}
        </Link>
      </p>
    </KartenSeite>
  );
};

export const Route = createFileRoute("/passwort-vergessen")({
  component: Vergessen,
  loader: () => anfrage(ANMELDUNG),
});
