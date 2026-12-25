import { expect, it } from "vitest";
import { togglLesen } from "./index.ts";

it("keeps two users of the same name apart by their id", () => {
  const text = [
    { format: "soll-toggl-api", version: 1, von: "2026-09-01", bis: "2026-09-30" },
    { kind: "user", id: 1, fullname: "Jan Meyer" },
    { kind: "user", id: 2, fullname: "Jan Meyer" },
    { kind: "user", id: 3, fullname: "Lina Petersen" },
    ...[1, 2, 3].map((id) => ({
      kind: "time_entry",
      id,
      user_id: id,
      start: "2026-09-01T06:00:00Z",
      stop: "2026-09-01T07:00:00Z",
    })),
  ]
    .map((satz) => JSON.stringify(satz))
    .join("\n");
  const { daten, fehler } = togglLesen(new TextEncoder().encode(text));
  expect(fehler).toEqual([]);
  expect(daten.buchungen.map((b) => b.person)).toEqual([
    "Jan Meyer (1)",
    "Jan Meyer (2)",
    "Lina Petersen",
  ]);
});
