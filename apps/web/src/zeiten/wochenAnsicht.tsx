import { Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { dauerText } from "../einrichtung/werte.ts";
import { Hinweise, IstZelle, Summen, TagLink } from "../monat/tabelle.tsx";
import { zeilenDesMonats } from "../monat/zeilen.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { uhrzeitText } from "./text.ts";

const zeit = (ms: number | null) => (ms === null ? "–" : uhrzeitText(ms));
const dauer = (minuten: number | null) => (minuten === null ? "–" : dauerText(minuten));

/**
 * The week of a person from Monday (#139): seven rows with begin, end, break, Ist (with the credit of
 * an absence, marked) and Soll, a holiday,
 * the absences and the findings; each day opens in Zeiten. Below, Soll, Ist and balance of the week, or
 * "nicht hinterlegt" with the days that lack a model. At the phone begin, end and break fall away.
 */
export const WochenAnsicht = (props: { datum: string; nutzerId: string | undefined }) => {
  const woche = abfrage(() =>
    ressourcen.arbeitswoche({ tag: props.datum, nutzerId: props.nutzerId }),
  );
  const ansicht = () => daten(woche.data);
  const zeilen = () => {
    const a = ansicht();
    if (!a) return [];
    return zeilenDesMonats(a.aufzeichnungen, a.befunde, a.geaenderteTage, Date.now(), a.tage);
  };
  return (
    <Loading>
      <Fehler text={woche.data.ok ? "" : m.laden_fehler()} />
      <Show when={ansicht()}>
        {(a) => (
          <>
            <div class="overflow-hidden rounded-xl border border-border bg-background">
              <Table beschriftung={m.zeiten_woche_tage()}>
                <Thead>
                  <Tr>
                    <Th>{m.monat_spalte_tag()}</Th>
                    <Th class="text-end max-sm:hidden">{m.monat_spalte_beginn()}</Th>
                    <Th class="text-end max-sm:hidden">{m.monat_spalte_ende()}</Th>
                    <Th class="text-end max-md:hidden">{m.monat_spalte_pause()}</Th>
                    <Th class="text-end">{m.monat_ist()}</Th>
                    <Th class="text-end">{m.monat_soll()}</Th>
                    <Th>{m.monat_spalte_hinweis()}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  <For each={zeilen()}>
                    {(zeile) => (
                      <Tr>
                        <th scope="row" class="h-10 whitespace-nowrap px-3 text-start font-medium">
                          <TagLink tag={zeile.tag} nutzerId={a().nutzerId} />
                        </th>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums max-sm:hidden">
                          <span dir="ltr">{zeit(zeile.beginn)}</span>
                        </Td>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums max-sm:hidden">
                          <span dir="ltr">{zeit(zeile.ende)}</span>
                        </Td>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums max-md:hidden">
                          <span dir="ltr">
                            {zeile.beginn === null ? "–" : dauer(zeile.pauseMinuten)}
                          </span>
                        </Td>
                        <Td class="text-end font-mono font-medium tabular-nums">
                          <IstZelle zeile={zeile} />
                        </Td>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums">
                          <Show
                            when={zeile.sollMinuten !== null}
                            fallback={<span class="font-sans">{m.soll_nicht_hinterlegt()}</span>}
                          >
                            <span dir="ltr">{dauer(zeile.sollMinuten)}</span>
                          </Show>
                        </Td>
                        <Td>
                          <Hinweise zeile={zeile} />
                        </Td>
                      </Tr>
                    )}
                  </For>
                </Tbody>
              </Table>
            </div>
            <Summen inhalt={a()} />
          </>
        )}
      </Show>
    </Loading>
  );
};
