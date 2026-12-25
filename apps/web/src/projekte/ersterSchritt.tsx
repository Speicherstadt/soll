import { Link } from "@tanstack/solid-router";
import { Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { knopfLink } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";

/**
 * The next step on Heute while the business has no order or no activity to book: its first
 * customer, its first order (#148), then an activity (#147). For owner and planner, who keep all
 * three; nothing while a list could not be loaded. Read under `<Loading>`.
 */
export const ErsterSchritt = () => {
  const kunden = abfrage(ressourcen.kunden);
  const projekte = abfrage(ressourcen.projekte);
  const taetigkeiten = abfrage(ressourcen.taetigkeiten);
  const schritt = () => {
    const k = daten(kunden.data)?.kunden;
    const p = daten(projekte.data)?.projekte;
    const t = daten(taetigkeiten.data)?.taetigkeiten;
    if (!k || !p || !t) return null;
    if (p.length > 0)
      return t.every((taetigkeit) => taetigkeit.archiviertAm !== null)
        ? { reiter: "taetigkeiten" as const, text: m.taetigkeit_anlegen() }
        : null;
    // an archived customer takes no order (auftraege.tsx)
    return k.every((kunde) => kunde.archiviertAm !== null)
      ? { reiter: "kunden" as const, text: m.kunde_erster() }
      : { reiter: "auftraege" as const, text: m.auftrag_erster() };
  };
  return (
    <Show when={schritt()}>
      {(ziel) => (
        <Link
          to="/projekte"
          search={{ reiter: ziel().reiter }}
          class={`${knopfLink} shrink-0 self-start`}
        >
          {ziel().text}
        </Link>
      )}
    </Show>
  );
};
