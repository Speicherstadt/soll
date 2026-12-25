import { expect, it } from "vitest";
import { mitOriginaldateien } from "../modules/arbeitszeit/index.ts";
import { uebernehmen } from "../modules/umzug/index.ts";

it("a failure reaches its caller and does not stop the queue", async () => {
  const lauf: string[] = [];
  const a = mitOriginaldateien(async () => {
    await new Promise((r) => setTimeout(r, 20));
    lauf.push("a");
    throw new Error("a");
  });
  const b = mitOriginaldateien((() => {
    lauf.push("b");
    throw new Error("b");
  }) as never);
  const c = mitOriginaldateien(async () => {
    lauf.push("c");
    return 3;
  });
  expect((await Promise.allSettled([a, b, c])).map((x) => x.status)).toEqual([
    "rejected",
    "rejected",
    "fulfilled",
  ]);
  expect(lauf).toEqual(["a", "b", "c"]);
});

it("a takeover waits while the clean-up runs", async () => {
  const stand = { frei: () => {}, gespeichert: false };
  const halt = mitOriginaldateien(
    () =>
      new Promise<void>((r) => {
        stand.frei = r;
      }),
  );
  const u = uebernehmen(
    {
      speicher: {
        speichern: async () => {
          stand.gespeichert = true;
          throw new Error("voll");
        },
      },
    } as never,
    {} as never,
    { datei: { bytes: new Uint8Array() } } as never,
  );
  u.catch(() => {});
  await new Promise((r) => setTimeout(r, 20));
  expect(stand.gespeichert).toBe(false);
  stand.frei();
  await halt;
  await expect(u).rejects.toThrow("voll");
  await expect(mitOriginaldateien(async () => 1)).resolves.toBe(1);
});
