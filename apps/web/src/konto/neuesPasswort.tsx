import { Input } from "@soll/ui";
import { m } from "../paraglide/messages.js";

/** The field for a new password, with the bounds the server checks (@speicherstadt/auth-baseline) */
export const NeuesPasswort = () => (
  <Input
    label={m.passwort_neu()}
    hinweis={m.passwort_hinweis()}
    name="passwort"
    type="password"
    autocomplete="new-password"
    required
    minlength={12}
    maxlength={128}
  />
);
