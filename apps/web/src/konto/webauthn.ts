/*
 * Passkeys in the browser (#211), on WebAuthn itself: it turns the server's JSON into what it needs
 * and its answer back (parse…FromJSON, toJSON), so no library is needed.
 */

type Umgebung = {
  isSecureContext: boolean;
  PublicKeyCredential?: object | undefined;
  location: { hostname: string };
};

const demo = () => import.meta.env.VITE_DEMO === "1";

/** Whether a passkey can be made or used here; never for a bare IP address, which WebAuthn refuses */
export const passkeysMoeglich = (umgebung: Umgebung = globalThis): boolean =>
  demo() ||
  (umgebung.isSecureContext &&
    umgebung.PublicKeyCredential !== undefined &&
    "parseCreationOptionsFromJSON" in umgebung.PublicKeyCredential &&
    !/^[\d.]+$|:/.test(umgebung.location.hostname));

export type Grund = "abgebrochen" | "vorhanden" | "adresse" | "fehler";
export type Ausgang = { ok: true; antwort: unknown } | { ok: false; grund: Grund };

const GRUND: Record<string, Grund> = {
  // the person closed the window, let it run out, or the device knows no passkey: all told alike
  NotAllowedError: "abgebrochen",
  AbortError: "abgebrochen",
  InvalidStateError: "vorhanden",
  // the page has another address than SOLL_URL
  SecurityError: "adresse",
};

export const grundVon = (fehler: unknown): Grund =>
  (fehler instanceof DOMException && GRUND[fehler.name]) || "fehler";

const ablauf = async (zeremonie: () => Promise<Credential | null>): Promise<Ausgang> => {
  // the demo has no server behind it, and must not leave a passkey on a visitor's device
  if (demo()) return { ok: true, antwort: null };
  try {
    const schluessel = await zeremonie();
    return schluessel
      ? { ok: true, antwort: (schluessel as PublicKeyCredential).toJSON() }
      : { ok: false, grund: "abgebrochen" };
  } catch (fehler) {
    return { ok: false, grund: grundVon(fehler) };
  }
};

/** Lets the device make a passkey, with the options from the server */
export const schluesselAnlegen = (optionen: unknown): Promise<Ausgang> =>
  ablauf(() =>
    navigator.credentials.create({
      publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
        optionen as PublicKeyCredentialCreationOptionsJSON,
      ),
    }),
  );

/** Lets the person choose one of the device's passkeys for this address */
export const schluesselBenutzen = (optionen: unknown): Promise<Ausgang> =>
  ablauf(() =>
    navigator.credentials.get({
      publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
        optionen as PublicKeyCredentialRequestOptionsJSON,
      ),
    }),
  );
