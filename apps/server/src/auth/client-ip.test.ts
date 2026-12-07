import { describe, expect, it } from "vitest";
import { CLIENT_IP_HEADER, clientIpErmittler, mitClientIp, proxysLesen } from "./client-ip.ts";

describe("clientIpErmittler", () => {
  it("Angriff: ignores spoofed X-Forwarded-For when the direct peer is not a trusted proxy", () => {
    const ermittle = clientIpErmittler(["127.0.0.1", "10.0.0.0/8"]);
    const headers = new Headers({ "x-forwarded-for": "198.51.100.42" });
    expect(ermittle(headers, "203.0.113.9")).toBe("203.0.113.9");
  });

  it("Angriff: strips caller-supplied x-soll-client-ip before setting the resolved IP", () => {
    const forged = new Request("http://localhost:8200/api/auth/sign-in/email", {
      method: "POST",
      headers: { [CLIENT_IP_HEADER]: "198.51.100.99" },
    });
    expect(mitClientIp(forged, "203.0.113.9").headers.get(CLIENT_IP_HEADER)).toBe("203.0.113.9");
    expect(mitClientIp(forged, undefined).headers.get(CLIENT_IP_HEADER)).toBeNull();
  });

  it("takes the rightmost untrusted entry from X-Forwarded-For behind trusted proxies", () => {
    const ermittle = clientIpErmittler(["127.0.0.1", "10.0.0.0/8"]);
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.1, 203.0.113.7, 10.0.0.5",
    });
    expect(ermittle(headers, "127.0.0.1")).toBe("203.0.113.7");
  });

  it("never trusts X-Forwarded-For when SOLL_TRUSTED_PROXIES is empty", () => {
    const ermittle = clientIpErmittler([]);
    const headers = new Headers({ "x-forwarded-for": "198.51.100.1" });
    expect(ermittle(headers, "127.0.0.1")).toBe("127.0.0.1");
  });
});

describe("proxysLesen", () => {
  it("parses comma and whitespace separated IPs and CIDRs", () => {
    expect(proxysLesen(undefined)).toEqual([]);
    expect(proxysLesen("127.0.0.1, 10.0.0.0/8  fd00::/8")).toEqual([
      "127.0.0.1",
      "10.0.0.0/8",
      "fd00::/8",
    ]);
  });

  it("rejects invalid entries with the variable name", () => {
    expect(() => proxysLesen("127.0.0.1, not-a-cidr")).toThrow(/SOLL_TRUSTED_PROXIES/);
  });
});
