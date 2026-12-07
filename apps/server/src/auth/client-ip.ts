import { createClientIp } from "@speicherstadt/auth-security/client-ip";
import { parseNetwork } from "@speicherstadt/auth-security/ip";

/*
 * Client IP for Better Auth's rate limits and sessions. Better Auth reads the client IP from a
 * request header and does not know the peer address of the TCP connection; trusting X-Forwarded-For
 * directly would allow any caller reaching the server to forge a fresh address on every request.
 * Soll therefore strips any incoming CLIENT_IP_HEADER and sets it from the socket peer address,
 * reading X-Forwarded-For only when the peer belongs to SOLL_TRUSTED_PROXIES (rightmost entry
 * outside trusted proxies).
 */

/** Internal header set by the HTTP server before handing requests to Hono/Better Auth; never trusted from outside */
export const CLIENT_IP_HEADER = "x-soll-client-ip";

/** Parses SOLL_TRUSTED_PROXIES (IP addresses or CIDR networks separated by comma or whitespace); throws on invalid entries */
export const proxysLesen = (text: string | undefined): string[] => {
  const eintraege = (text ?? "").split(/[\s,]+/).filter(Boolean);
  for (const eintrag of eintraege) {
    try {
      parseNetwork(eintrag);
    } catch {
      throw new Error(`SOLL_TRUSTED_PROXIES: "${eintrag}" is not an IP address or CIDR network`);
    }
  }
  return eintraege;
};

/** Resolves the client IP from the peer address and, only behind trusted proxies, X-Forwarded-For */
export const clientIpErmittler = (
  proxys: readonly string[],
): ((headers: Headers, remoteAddress: string | undefined) => string | undefined) => {
  const ermittle = createClientIp({ trustedProxies: proxys });
  return (headers, remoteAddress) => ermittle(headers, remoteAddress) ?? undefined;
};

/** Strips any caller-supplied CLIENT_IP_HEADER and sets the resolved client IP */
export const mitClientIp = (request: Request, ip: string | undefined): Request => {
  const copy = new Request(request);
  copy.headers.delete(CLIENT_IP_HEADER);
  if (ip) copy.headers.set(CLIENT_IP_HEADER, ip);
  return copy;
};
