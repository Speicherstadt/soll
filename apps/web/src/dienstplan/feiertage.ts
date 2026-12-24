import type { Tag } from "@soll/arbeitszeit";
import type { Woche } from "./typen.ts";

/** The holiday on a day at the site of the plan, "" on any other; two on one day (1 May 2008) both */
export const feiertagName = (feiertage: Woche["feiertage"], tag: Tag): string =>
  feiertage
    .filter((f) => f.tag === tag)
    .map((f) => f.name)
    .join(" · ");
