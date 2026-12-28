/**
 * Checks the built website; what is checked is in @speicherstadt/docs/check: links and anchors, search engine tags,
 * noindex only on 404, Markdown left as text (lists too), the date under each page, no foreign fonts. Here are the
 * rules only Soll has.
 */
import { join } from "node:path";
import { runCheck } from "@speicherstadt/docs/check";
import { LANGUAGES, SITE } from "../src/site.ts";

await runCheck(join(import.meta.dirname, "../dist"), {
  site: SITE,
  languages: Object.keys(LANGUAGES),
  // .github/workflows/docs.yml adds the demo after the build
  later: ["/demo/"],
  everywhere: ["teufel-it.de/de/impressum/", "speicherstadt.org/datenschutz/"],
  required: [["CNAME", "soll.work"]],
});
