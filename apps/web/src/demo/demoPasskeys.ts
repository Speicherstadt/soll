import { type Daten, PFAD, type ressourcen } from "../abfragen/schluessel.ts";

type Passkeys = Daten<typeof ressourcen.passkeys>;

const passkeys = new Map([
  ["pk1", { name: "iPhone", angelegtAm: Date.parse("2026-10-05T08:12:00Z") }],
]);

export const demoPasskeys = (): Passkeys => ({
  passkeys: [...passkeys].map(([passkeyId, angaben]) => ({ passkeyId, ...angaben })),
});

/** Adds, renames or removes one; the device is never asked (konto/webauthn.ts) */
export const demoPasskeyWrite = (
  pfad: string,
  body: Record<string, unknown>,
  methode: string,
): void => {
  const name = String(body.name ?? "");
  if (pfad === "/api/auth/passkey/verify-registration")
    passkeys.set(`pk-${Date.now()}`, { name, angelegtAm: Date.now() });
  if (!pfad.startsWith(`${PFAD.passkeys}/`)) return;
  const id = pfad.slice(PFAD.passkeys.length + 1);
  const alt = passkeys.get(id);
  if (methode === "DELETE") passkeys.delete(id);
  if (methode === "PATCH" && alt) passkeys.set(id, { ...alt, name });
};
