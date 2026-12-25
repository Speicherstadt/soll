import { TEST_URL, type testServer } from "../test-server.ts";

/** Sends the headers, does `dazwischen` once the server waits for the body, then sends the body */
export const angehalten = async (
  server: ReturnType<typeof testServer>,
  anfrage: { methode?: string; pfad: string; kopf: Record<string, string>; inhalt: string },
  dazwischen: () => Promise<unknown>,
) => {
  const gelesen = Promise.withResolvers<void>();
  const weiter = Promise.withResolvers<void>();
  const body = new ReadableStream(
    {
      pull: async (strom) => {
        gelesen.resolve();
        await weiter.promise;
        if (anfrage.inhalt) strom.enqueue(new TextEncoder().encode(anfrage.inhalt));
        strom.close();
      },
    },
    { highWaterMark: 0 },
  );
  const antwort = server.app.request(`${TEST_URL}${anfrage.pfad}`, {
    method: anfrage.methode ?? "POST",
    headers: anfrage.kopf,
    body,
    duplex: "half",
  } as RequestInit);
  await gelesen.promise;
  await dazwischen();
  weiter.resolve();
  return antwort;
};
