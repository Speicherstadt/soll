import { afterEach, describe, expect, it, vi } from "vitest";
import * as betrieb from "../betrieb/index.ts";
import { abgleichSchleife } from "./lauf.ts";
import type { HabenDeps } from "./uebergabe.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the loop of the sync", () => {
  it("runs at the start and after every interval until it is stopped", async () => {
    vi.useFakeTimers();
    const laeufe = vi.spyOn(betrieb, "betriebeMitModul").mockReturnValue([]);
    const stoppen = abgleichSchleife({} as HabenDeps, Date.now, () => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(laeufe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(6 * 60 * 60_000);
    expect(laeufe).toHaveBeenCalledTimes(2);
    stoppen();
    await vi.advanceTimersByTimeAsync(12 * 60 * 60_000);
    expect(laeufe).toHaveBeenCalledTimes(2);
  });
});
