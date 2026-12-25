import { Button } from "@soll/ui";
import { createFileRoute, Link } from "@tanstack/solid-router";
import { createSignal, Show } from "solid-js";
import type { passwortLinkRouten } from "../../../server/src/routes/passwort.ts";
import { anfrage, api, route } from "../api.ts";
import { knopfLink } from "../einrichtung/stil.ts";
import { NeuesPasswort } from "../konto/neuesPasswort.tsx";
import { m } from "../paraglide/messages.js";
import { Fehler, KartenSeite } from "../rahmen/karte.tsx";
import { sitzungNeu } from "../sitzung/sitzung.ts";

/** The account an open link is for, by its token, without a session */
const linkVon = (token: string) =>
  route<typeof passwortLinkRouten, "/:token">(`/api/v1/passwort/${encodeURIComponent(token)}`);

const FEHLER: Record<string, () => string> = {
  netz: m.fehler_netz,
  zu_viele: m.fehler_zu_viele,
  link_ungueltig: m.einladung_ungueltig,
};

/**
 * Setting a new password with a link (#208). It does not sign in by itself: an owner who opens the
 * link on their own device would silently become the other person.
 */
const Setzen = (props: { token: string; anmeldename: string }) => {
  const [fehler, setFehler] = createSignal("");
  const [gesetzt, setGesetzt] = createSignal(false);
  const [laeuft, setLaeuft] = createSignal(false);
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    if (laeuft()) return;
    setLaeuft(true);
    setFehler("");
    const daten = new FormData(event.currentTarget as HTMLFormElement);
    const antwort = await api(linkVon(props.token).pfad, {
      body: { passwort: String(daten.get("passwort")) },
    });
    setLaeuft(false);
    if (!antwort.ok) return setFehler((FEHLER[antwort.fehler] ?? m.fehler_speichern)());
    setGesetzt(true);
    // the person's own session on this device has ended with the others
    await sitzungNeu();
  };
  return (
    <Show
      when={!gesetzt()}
      fallback={
        <>
          <p role="status">{m.passwort_gesetzt({ name: props.anmeldename })}</p>
          <Link to="/anmelden" class={knopfLink}>
            {m.anmelden_titel()}
          </Link>
        </>
      }
    >
      <p>{m.passwort_neu_text({ name: props.anmeldename })}</p>
      <form class="flex flex-col gap-4" onSubmit={absenden}>
        {/* for the password manager, which stores the new password under this name */}
        <input type="text" autocomplete="username" value={props.anmeldename} readonly hidden />
        <NeuesPasswort />
        <Fehler text={fehler()} />
        <Button type="submit" size="lg" disabled={laeuft()}>
          {m.passwort_setzen()}
        </Button>
      </form>
    </Show>
  );
};

const PasswortSeite = () => {
  const daten = Route.useLoaderData();
  const params = Route.useParams();
  const gefunden = () => {
    const antwort = daten();
    return antwort.ok ? antwort.daten : undefined;
  };
  const grund = () => {
    const antwort = daten();
    return antwort.ok ? "" : (FEHLER[antwort.fehler] ?? m.einladung_ungueltig)();
  };
  return (
    <KartenSeite titel={m.passwort_neu()}>
      <Show when={gefunden()} fallback={<p role="alert">{grund()}</p>}>
        {(link) => <Setzen token={params().token} anmeldename={link().anmeldename} />}
      </Show>
    </KartenSeite>
  );
};

export const Route = createFileRoute("/passwort/$token")({
  component: PasswortSeite,
  loader: ({ params }) => anfrage(linkVon(params.token)),
});
