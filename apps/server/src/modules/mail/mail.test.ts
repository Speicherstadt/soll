import { createServer } from "node:net";
import { describe, expect, it } from "vitest";
import { smtpMailer, smtpTransportOptionen, zustellbar } from "./index.ts";
import { smtpTestServer } from "./smtp-test.ts";

describe("mail over SMTP", () => {
  it("delivers text and attachment to an SMTP server", async () => {
    const smtp = await smtpTestServer();
    const senden = smtpMailer(smtp.url, "Soll <soll@betrieb.test>");
    const ergebnis = await senden({
      an: "lea@elbblick.test",
      betreff: "Dein Stundenzettel",
      text: "Prüfwert: Nr. 1 · abc",
      anhang: {
        name: "stundenzettel.pdf",
        inhalt: new Uint8Array([37, 80, 68, 70]),
        typ: "application/pdf",
      },
    });
    expect(ergebnis).toEqual({ ok: true });
    expect(smtp.empfangen).toHaveLength(1);
    expect(smtp.empfangen[0]?.an).toEqual(["lea@elbblick.test"]);
    expect(smtp.empfangen[0]?.betreff).toBe("Dein Stundenzettel");
    expect(smtp.empfangen[0]?.text.trim()).toBe("Prüfwert: Nr. 1 · abc");
    expect(smtp.empfangen[0]?.anhaenge[0]?.name).toBe("stundenzettel.pdf");
    expect(smtp.empfangen[0]?.anhaenge[0]?.inhalt.toString("latin1")).toBe("%PDF");
  });

  it("Angriff: refuses plaintext SMTP without STARTTLS and never sends credentials", async () => {
    const empfangen: string[] = [];
    const server = createServer((socket) => {
      socket.write("220 fake.smtp ESMTP\r\n");
      socket.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        empfangen.push(text);
        if (/^EHLO/i.test(text)) {
          // Attacker strips STARTTLS from the capabilities
          socket.write("250-fake.smtp\r\n250 AUTH PLAIN LOGIN\r\n");
        } else if (/^STARTTLS/i.test(text)) {
          socket.write("502 5.5.1 STARTTLS not supported\r\n");
        } else if (/^QUIT/i.test(text)) {
          socket.write("221 Bye\r\n");
        } else {
          socket.write("250 OK\r\n");
        }
      });
      socket.on("error", () => {});
    });
    await new Promise<void>((bereit) => server.listen(0, "127.0.0.1", bereit));
    const adresse = server.address();
    const port = typeof adresse === "object" && adresse ? adresse.port : 0;

    try {
      const senden = smtpMailer(
        `smtp://soll:streng-geheim-pw@127.0.0.1:${port}`,
        "Soll <soll@betrieb.test>",
      );
      expect(await senden({ an: "lea@elbblick.test", betreff: "Test", text: "Inhalt" })).toEqual({
        ok: false,
      });
    } finally {
      server.close();
    }

    const mitschnitt = empfangen.join("");
    expect(mitschnitt).toMatch(/^EHLO\b/im);
    expect(mitschnitt).not.toContain("streng-geheim-pw");
    expect(mitschnitt).not.toMatch(/\bAUTH\b/i);
    expect(mitschnitt).not.toMatch(/\bMAIL FROM\b/i);
  });

  it("strips CR/LF from subjects before sending", async () => {
    const smtp = await smtpTestServer();
    const senden = smtpMailer(smtp.url, "Soll <soll@betrieb.test>");
    expect(
      await senden({
        an: "lea@elbblick.test",
        betreff: "Stundenzettel\r\n\r\nBcc: fremd@evil.example",
        text: "Hallo",
      }),
    ).toEqual({ ok: true });
    expect(smtp.empfangen).toHaveLength(1);
    expect(smtp.empfangen[0]?.betreff).toBe("Stundenzettel Bcc: fremd@evil.example");
    expect(smtp.empfangen[0]?.an).toEqual(["lea@elbblick.test"]);
  });

  it("derives TLS, STARTTLS, ?tls=no, timeouts, and safety flags from the URL", () => {
    expect(smtpTransportOptionen("smtps://soll:pw@mail.example.de")).toMatchObject({
      host: "mail.example.de",
      port: 465,
      secure: true,
      requireTLS: false,
      ignoreTLS: false,
      auth: { user: "soll", pass: "pw" },
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      socketTimeout: 60_000,
      logger: false,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    expect(smtpTransportOptionen("smtp://soll:pw@mail.example.de")).toMatchObject({
      port: 587,
      secure: false,
      requireTLS: true,
      ignoreTLS: false,
    });
    expect(smtpTransportOptionen("smtp://127.0.0.1:2525?tls=no")).toMatchObject({
      port: 2525,
      secure: false,
      requireTLS: false,
      ignoreTLS: true,
    });
    expect(() => smtpTransportOptionen("smtps://mail.example.de?tls=no")).toThrow(/smtps/i);
    for (const ohneHost of ["smtp://", "smtp:///pfad", "smtp://?tls=no", "smtp:mail.example.de"]) {
      expect(() => smtpTransportOptionen(ohneHost), ohneHost).toThrow(/host/i);
    }
  });

  it("returns an error as a value when no server answers", async () => {
    const senden = smtpMailer("smtp://127.0.0.1:1", "soll@betrieb.test");
    expect(await senden({ an: "lea@elbblick.test", betreff: "x", text: "x" })).toEqual({
      ok: false,
    });
  });

  it("does not send to the placeholder of an invitation without e-mail", () => {
    expect(zustellbar("lea@elbblick.test")).toBe(true);
    expect(zustellbar("abc@einladung.soll.invalid")).toBe(false);
    expect(zustellbar(null)).toBe(false);
  });
});
