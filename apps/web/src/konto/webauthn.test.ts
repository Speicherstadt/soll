import { afterEach, describe, expect, it, vi } from "vitest";
import { grundVon, passkeysMoeglich } from "./webauthn.ts";

afterEach(() => vi.unstubAllEnvs());

const kann = { parseCreationOptionsFromJSON: () => ({}) };

describe("passkeysMoeglich", () => {
  it("wants a secure address with a name and a browser that reads the server's options", () => {
    const moeglich = (hostname: string, PublicKeyCredential?: object, isSecureContext = true) =>
      passkeysMoeglich({ isSecureContext, PublicKeyCredential, location: { hostname } });
    expect(moeglich("soll.example.de", kann)).toBe(true);
    expect(moeglich("localhost", kann)).toBe(true);
    expect(moeglich("soll.example.de")).toBe(false);
    expect(moeglich("soll.example.de", {})).toBe(false);
    expect(moeglich("soll.example.de", kann, false)).toBe(false);
    // WebAuthn knows no IP address as the party a passkey belongs to
    expect(moeglich("192.168.1.20", kann)).toBe(false);
    expect(moeglich("[fd00::1]", kann)).toBe(false);
  });

  it("is so in the demo, which shows the way without a real passkey", () => {
    vi.stubEnv("VITE_DEMO", "1");
    const alt = { isSecureContext: false, location: { hostname: "127.0.0.1" } };
    expect(passkeysMoeglich(alt)).toBe(true);
  });
});

describe("grundVon", () => {
  it("tells a person who closed the window from an error", () => {
    const grund = (name: string) => grundVon(new DOMException("", name));
    expect(grund("NotAllowedError")).toBe("abgebrochen");
    expect(grund("AbortError")).toBe("abgebrochen");
    expect(grund("InvalidStateError")).toBe("vorhanden");
    expect(grund("SecurityError")).toBe("adresse");
    expect(grund("UnknownError")).toBe("fehler");
    expect(grundVon(new TypeError("x"))).toBe("fehler");
  });
});
