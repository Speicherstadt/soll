import { m } from "../paraglide/messages.js";
import { Passkeys } from "./passkeys.tsx";
import { PasswortAendern } from "./passwortAendern.tsx";

/** How the person signs in, in the settings: each way is a part of its own below the heading */
export const Anmeldung = () => (
  <section class="flex flex-col gap-4">
    <h2 class="font-semibold">{m.konto_anmeldung()}</h2>
    <PasswortAendern />
    <Passkeys />
  </section>
);
