import { smtpAccessFromUrl, smtpOptions } from "@speicherstadt/mail/smtp";
import nodemailer from "nodemailer";

/** A mail with an optional attachment, plain text (no HTML: nothing to render, nothing to track) */
export type Nachricht = {
  an: string;
  betreff: string;
  text: string;
  anhang?: { name: string; inhalt: Uint8Array; typ: string };
};

/** Sends a mail; errors come back as values (CLAUDE.md), the reason never with the address */
export type Mailer = (nachricht: Nachricht) => Promise<{ ok: true } | { ok: false }>;

/**
 * Transport options from `SOLL_SMTP_URL`: `smtps://` uses implicit TLS (465), `smtp://` requires
 * STARTTLS (587) and aborts before AUTH if the server does not offer it (RFC 3207, Section 6);
 * `?tls=no` disables TLS only when explicitly requested (local relays or tests).
 */
export const smtpTransportOptionen = (url: string) => {
  const zugang = smtpAccessFromUrl(url);
  if (!zugang.host) throw new Error("SMTP URL is missing a host");
  return {
    ...smtpOptions(zugang),
    // Attachments are always passed as bytes; never read local files or URLs from message fields
    disableFileAccess: true,
    disableUrlAccess: true,
  };
};

/**
 * Mail over SMTP from the configuration (`SOLL_SMTP_URL`, e.g. smtps://user:pass@mail.example:465,
 * and `SOLL_MAIL_VON`). The password stays in the environment, never in the database.
 */
export const smtpMailer = (url: string, von: string): Mailer => {
  const transport = nodemailer.createTransport(smtpTransportOptionen(url));
  return async (nachricht) => {
    try {
      await transport.sendMail({
        from: von,
        to: nachricht.an,
        // Strip CR/LF from subjects so untrusted text cannot inject mail headers
        subject: nachricht.betreff.replace(/[\r\n]+/g, " "),
        text: nachricht.text,
        attachments: nachricht.anhang
          ? [
              {
                filename: nachricht.anhang.name,
                content: Buffer.from(nachricht.anhang.inhalt),
                contentType: nachricht.anhang.typ,
              },
            ]
          : [],
      });
      return { ok: true };
    } catch {
      return { ok: false };
    }
  };
};

/** Whether an address can receive mail: one invited without e-mail has a placeholder (S-106) */
export const zustellbar = (adresse: string | null | undefined): adresse is string =>
  typeof adresse === "string" && adresse.includes("@") && !adresse.endsWith(".invalid");
