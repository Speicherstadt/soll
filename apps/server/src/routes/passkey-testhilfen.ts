import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import type { testServer } from "../test-server.ts";
import { TEST_URL } from "../test-server.ts";
import { ALT } from "./passwort-testhilfen.ts";

/* An authenticator in software: one passkey (ES256, attestation "none"), as WebAuthn describes it */

type Browser = Pick<ReturnType<ReturnType<typeof testServer>["browser"]>, "anfrage">;

const sha256 = (daten: Uint8Array | string) => createHash("sha256").update(daten).digest();
const b64 = (daten: Uint8Array) => Buffer.from(daten).toString("base64url");

/** CBOR of what is needed here: numbers below 24, 24 to 255 bytes, text below 24 characters and maps */
type Cbor = number | string | Uint8Array | Map<number | string, Cbor>;
const cbor = (wert: Cbor): Buffer => {
  if (typeof wert === "number") return Buffer.from([wert >= 0 ? wert : 0x20 + (-1 - wert)]);
  if (typeof wert === "string")
    return Buffer.concat([Buffer.from([0x60 + wert.length]), Buffer.from(wert)]);
  if (wert instanceof Uint8Array) return Buffer.concat([Buffer.from([0x58, wert.length]), wert]);
  const teile = [...wert].flatMap(([k, v]) => [cbor(k), cbor(v)]);
  return Buffer.concat([Buffer.from([0xa0 + wert.size]), ...teile]);
};

const clientDaten = async (optionen: Response, type: string) => {
  const { challenge } = (await optionen.json()) as { challenge: string };
  return Buffer.from(JSON.stringify({ type, challenge, origin: TEST_URL }));
};

export const passkeyGeraet = () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const { x = "", y = "" } = publicKey.export({ format: "jwk" });
  const kennung = randomBytes(32);
  const id = b64(kennung);
  const rp = sha256(new URL(TEST_URL).hostname);
  const senden = (
    browser: Browser,
    pfad: string,
    response: Record<string, string>,
    weiteres: Record<string, unknown> = {},
  ) =>
    browser.anfrage(pfad, {
      body: {
        ...weiteres,
        response: { id, rawId: id, type: "public-key", clientExtensionResults: {}, response },
      },
    });
  return {
    id,
    /**
     * Adds the passkey to the account signed in there, or answers with the refusal of the password.
     * `optionen` came from another browser, `geprueft` says whether the device checked its user.
     */
    eintragen: async (
      browser: Browser,
      {
        passwort = ALT,
        name = "Handy",
        optionen,
        geprueft = true,
        ...weiteres
      }: {
        passwort?: string;
        name?: string | undefined;
        optionen?: Response;
        geprueft?: boolean;
        createSession?: boolean;
      } = {},
    ) => {
      const erlaubt =
        optionen ??
        (await browser.anfrage("/api/v1/konto/passkeys/optionen", { body: { passwort } }));
      if (!erlaubt.ok) return erlaubt;
      const daten = await clientDaten(erlaubt, "webauthn.create");
      const schluessel = cbor(
        new Map<number, Cbor>([
          [1, 2],
          [3, -7],
          [-1, 1],
          [-2, Buffer.from(x, "base64url")],
          [-3, Buffer.from(y, "base64url")],
        ]),
      );
      const authData = Buffer.concat([
        rp,
        Buffer.from([geprueft ? 0x45 : 0x41, 0, 0, 0, 0]),
        Buffer.alloc(16),
        Buffer.from([0, kennung.length]),
        kennung,
        schluessel,
      ]);
      const nachweis = new Map<string, Cbor>([
        ["fmt", "none"],
        ["attStmt", new Map()],
        ["authData", authData],
      ]);
      return senden(
        browser,
        "/api/auth/passkey/verify-registration",
        { clientDataJSON: b64(daten), attestationObject: b64(cbor(nachweis)) },
        { name, ...weiteres },
      );
    },
    /** Signs in with it */
    anmelden: async (browser: Browser, geprueft = true) => {
      const optionen = await browser.anfrage("/api/auth/passkey/generate-authenticate-options");
      const daten = await clientDaten(optionen, "webauthn.get");
      const authData = Buffer.concat([rp, Buffer.from([geprueft ? 0x05 : 0x01, 0, 0, 0, 0])]);
      const signatur = sign("sha256", Buffer.concat([authData, sha256(daten)]), privateKey);
      return senden(browser, "/api/auth/passkey/verify-authentication", {
        clientDataJSON: b64(daten),
        authenticatorData: b64(authData),
        signature: b64(signatur),
      });
    },
  };
};
