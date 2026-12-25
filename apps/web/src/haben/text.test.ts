import { expect, it } from "vitest";
import { m } from "../paraglide/messages.js";
import { habenFehler } from "./text.ts";

it("says that the role no longer allows it, not to check the input", () => {
  expect(habenFehler("keine_berechtigung")).toBe(m.person_fehler_recht());
});
