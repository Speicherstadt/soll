import { Input, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { Link } from "@tanstack/solid-router";
import { createSignal, createUniqueId, For, Show } from "solid-js";
import { feld, knopfLink } from "../einrichtung/stil.ts";
import { centAus, dauerText, euroText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { getLocale } from "../paraglide/runtime.js";
import { Fehler } from "../rahmen/karte.tsx";
import { budgetMinutenAus } from "./budget.ts";
import { BudgetVerbrauch } from "./budgetStand.tsx";
import { FarbPunkt, FarbWahl } from "./farbe.tsx";
import { type ProjektQuelle, zeilenAktionen } from "./quelle.ts";
import { Aktionen, LeerText, NeuFormular, Stand } from "./teile.tsx";
import { budgetCentVon, type Projekt } from "./typen.ts";
import { fehlerText } from "./werte.ts";

/** The budget of an order in hours and (for whoever keeps the orders) euros, with its threshold */
const budgetText = (projekt: Projekt): string => {
  const teile = [
    projekt.budgetMinuten === null ? null : dauerText(projekt.budgetMinuten),
    ((cent) => (cent === null ? null : euroText(cent, getLocale())))(budgetCentVon(projekt)),
  ].filter((teil): teil is string => teil !== null);
  return teile.length === 0 ? m.budget_keins() : teile.join(" · ");
};

/** An optional field: empty is none, anything else must read as a value */
const optional = (text: string, lesen: (text: string) => number | null) =>
  text.trim() === "" ? { wert: null } : { wert: lesen(text), ungueltig: lesen(text) === null };

/** The new order: customer, name, number, budget in hours and euros, threshold, color */
const NeuerAuftrag = (props: { quelle: ProjektQuelle }) => {
  const id = createUniqueId();
  const [fehler, setFehler] = createSignal("");
  const aktionen = zeilenAktionen("projekte", setFehler);
  const kunden = () => props.quelle.kunden().filter((kunde) => kunde.archiviertAm === null);
  const anlegen = async (daten: FormData, form: HTMLFormElement) => {
    const minuten = optional(String(daten.get("stunden")), budgetMinutenAus);
    const cent = optional(String(daten.get("euro")), centAus);
    if (minuten.ungueltig || cent.ungueltig) {
      setFehler("ungueltig");
      return false;
    }
    const nummer = String(daten.get("nummer")).trim();
    const ok = await aktionen.anlegen({
      kundeId: String(daten.get("kunde")),
      name: String(daten.get("name")).trim(),
      ...(nummer ? { nummer } : {}),
      budgetMinuten: minuten.wert,
      budgetCent: cent.wert,
      warnungProzent: Number(daten.get("warnung")),
      farbe: String(daten.get("farbe")) || null,
    });
    if (ok) form.reset();
    return ok;
  };
  return (
    <Show
      when={kunden().length > 0}
      fallback={
        <div class="flex flex-wrap items-center gap-3">
          <p class="text-muted-foreground">{m.auftrag_kunde_fehlt()}</p>
          <Link to="/projekte" search={{ reiter: "kunden" }} class={knopfLink}>
            {m.kunde_anlegen()}
          </Link>
        </div>
      }
    >
      <NeuFormular
        label={m.auftrag_anlegen()}
        knopf={m.auftrag_anlegen()}
        fehler={fehler()}
        arbeitet={aktionen.arbeitet()}
        onSubmit={anlegen}
      >
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-kunde`} class="font-medium">
            {m.auftrag_kunde()}
          </label>
          <select id={`${id}-kunde`} name="kunde" class={feld} required>
            <For each={kunden()}>
              {(kunde) => <option value={kunde.kundeId}>{kunde.name}</option>}
            </For>
          </select>
        </div>
        <Input label={m.auftrag_name()} name="name" required maxlength={100} />
        <Input label={m.auftrag_nummer()} name="nummer" maxlength={40} />
        <Input
          label={m.auftrag_budget_stunden()}
          hinweis={m.auftrag_budget_stunden_hinweis()}
          name="stunden"
          inputmode="numeric"
        />
        <Input
          label={m.auftrag_budget_euro()}
          hinweis={m.auftrag_budget_euro_hinweis()}
          name="euro"
          inputmode="decimal"
        />
        <Input
          label={m.auftrag_warnung()}
          name="warnung"
          type="number"
          min={1}
          max={100}
          step={1}
          value="80"
          required
        />
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-farbe`} class="font-medium">
            {m.auftrag_farbe()}
          </label>
          <FarbWahl id={`${id}-farbe`} name="farbe" />
        </div>
      </NeuFormular>
    </Show>
  );
};

/** The orders: everyone who books project time reads them, owner and planner keep them (S-601) */
export const Auftraege = (props: { quelle: ProjektQuelle }) => {
  const [fehler, setFehler] = createSignal("");
  const aktionen = zeilenAktionen("projekte", setFehler);
  const farbWahl = (projekt: Projekt) => (
    <FarbWahl
      label={m.auftrag_farbe_fuer({ name: projekt.name })}
      wert={projekt.farbe}
      onChange={(farbe) => aktionen.aendern(projekt.projektId, { farbe })}
    />
  );
  const kundeName = (kundeId: string) =>
    props.quelle.kunden().find((kunde) => kunde.kundeId === kundeId)?.name ?? "";
  return (
    <div class="flex flex-col gap-4">
      <Show when={props.quelle.verwalten}>
        <NeuerAuftrag quelle={props.quelle} />
      </Show>
      <LeerText leer={props.quelle.projekte().length === 0} text={m.auftraege_leer()} />
      <Table beschriftung={m.auftraege_liste()} class="max-md:[&_:is(td,th)]:px-1.5">
        <Thead>
          <Tr>
            <Th>{m.auftrag_name()}</Th>
            <Th>{m.spalte_budget()}</Th>
            <Show when={props.quelle.verwalten}>
              <Th class="hidden sm:table-cell">{m.auftrag_farbe()}</Th>
              <Th>
                <span class="sr-only">{m.spalte_aktionen()}</span>
              </Th>
            </Show>
          </Tr>
        </Thead>
        <Tbody>
          <For each={props.quelle.projekte()}>
            {(projekt) => (
              <Tr>
                <Td class="py-1.5">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="inline-flex items-center gap-2">
                      <FarbPunkt farbe={projekt.farbe} />
                      {/* one click to its bookings in the evaluation (#140) */}
                      <Link
                        to="/projekte"
                        search={{ reiter: "auswertung", auftrag: projekt.projektId }}
                        aria-label={m.auftrag_buchungen({ name: projekt.name })}
                        class="font-medium underline decoration-border underline-offset-2 hover:decoration-foreground focus-visible:decoration-foreground"
                      >
                        {projekt.name}
                      </Link>
                    </span>
                    <Stand archiviertAm={projekt.archiviertAm} />
                  </span>
                  <span class="block text-[12px] text-muted-foreground">
                    {[kundeName(projekt.kundeId), projekt.nummer].filter(Boolean).join(" · ")}
                  </span>
                  {/* on the phone the color is chosen below the name: a column of its own is too
                      narrow; as wide as the longest name, or the cell would cut it off */}
                  <Show when={props.quelle.verwalten}>
                    <div class="mt-1.5 w-max sm:hidden">{farbWahl(projekt)}</div>
                  </Show>
                </Td>
                <Td class="py-1.5">
                  <span class="block">{budgetText(projekt)}</span>
                  <Show when={projekt.budgetMinuten !== null || budgetCentVon(projekt) !== null}>
                    <span class="block text-[12px] text-muted-foreground">
                      {m.budget_warnung_ab({ prozent: String(projekt.warnungProzent) })}
                    </span>
                  </Show>
                  <BudgetVerbrauch zeilen={projekt.budget ?? []} />
                </Td>
                <Show when={props.quelle.verwalten}>
                  <Td class="hidden py-1.5 sm:table-cell">{farbWahl(projekt)}</Td>
                  <Td>
                    <Aktionen
                      gestapelt
                      name={projekt.name}
                      archiviertAm={projekt.archiviertAm}
                      archivieren={(an) => aktionen.archivieren(projekt.projektId, an)}
                      entfernen={() => aktionen.entfernen(projekt.projektId)}
                    />
                  </Td>
                </Show>
              </Tr>
            )}
          </For>
        </Tbody>
      </Table>
      <Fehler text={fehler() ? fehlerText(fehler()) : ""} />
    </div>
  );
};
