import { m } from "../paraglide/messages.js";
import type { Person } from "./typen.ts";

/** A person in a choice of whose times, marked when only past ones are left */
export const personText = ({ name, frueher }: Person): string =>
  frueher ? m.person_frueher({ name }) : name;
