// docs/ as a website at https://soll.work/; most of it comes from @speicherstadt/docs (Speicherstadt/bausteine).
// .github/workflows/docs.yml publishes it and adds the demo under /demo/. docs/solid-2.0/ (a reference for developers)
// is not part of the site: content.config.ts reads docs/*.md only.
import { docsConfig } from "@speicherstadt/docs";
import { defineConfig } from "astro/config";
import { version } from "../package.json";
import { footer } from "./src/footer.ts";
import { movedAnchors } from "./src/moved-anchors.ts";
import { nav } from "./src/nav.ts";
import { DESCRIPTION, LANGUAGES, REPO, SITE } from "./src/site.ts";
import { symbols } from "./src/symbols.ts";

export default defineConfig(
  docsConfig({
    site: SITE,
    title: "Soll",
    description: DESCRIPTION,
    languages: LANGUAGES,
    // --success from DESIGN.md (clocked in, month closed), also on the main button; as text 5.0:1 on white, 11.4:1 on
    // the dark background
    accent: { light: "#15803d", dark: "#4ade80", button: true },
    version,
    repo: REPO,
    nav,
    movedAnchors,
    footer,
    symbols,
    // CNAME keeps the custom domain on GitHub Pages
    files: ["CNAME", "assets/**"],
    pictures: "assets/screenshots/*.png",
    previewImage: "assets/screenshots/heute-light-desktop.png",
    starlight: {
      logo: { src: "../apps/web/public/icon.svg" },
      head: [{ tag: "meta", attrs: { name: "author", content: "Tristan Teufel" } }],
    },
  }),
);
