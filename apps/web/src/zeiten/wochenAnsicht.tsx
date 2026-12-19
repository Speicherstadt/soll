import { Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { dauerText } from "../einrichtung/werte.ts";
import { Hinweise, Summen, TagLink } from "../monat/tabelle.tsx";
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
    const zeilen = zeilenDesMonats(a.aufzeichnungen, a.befunde, a.geaenderteTage, Date.now());
    const tage = new Map(a.tage.map((tag) => [tag.tag, tag]));
    // the Soll as the week counts it: 0 on a holiday, as the month's sums count it
    return zeilen.map((zeile) => ({
      zeile: { ...zeile, sollMinuten: tage.get(zeile.tag)?.sollMinuten ?? null },
      feiertag: tage.get(zeile.tag)?.feiertag ?? null,
      gutschrift: tage.get(zeile.tag)?.gutschriftMinuten ?? 0,
    }));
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
                    {(eintrag) => (
                      <Tr>
                        <th scope="row" class="h-10 whitespace-nowrap px-3 text-start font-medium">
                          <TagLink tag={eintrag.zeile.tag} nutzerId={a().nutzerId} />
                        </th>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums max-sm:hidden">
                          <span dir="ltr">{zeit(eintrag.zeile.beginn)}</span>
                        </Td>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums max-sm:hidden">
                          <span dir="ltr">{zeit(eintrag.zeile.ende)}</span>
                        </Td>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums max-md:hidden">
                          <span dir="ltr">
                            {eintrag.zeile.beginn === null
                              ? "–"
                              : dauer(eintrag.zeile.pauseMinuten)}
                          </span>
                        </Td>
                        <Td class="text-end font-mono font-medium tabular-nums">
                          <Show
                            when={eintrag.zeile.beginn !== null || eintrag.gutschrift > 0}
                            fallback="–"
                          >
                            <span dir="ltr">
                              {dauer(eintrag.zeile.arbeitsMinuten + eintrag.gutschrift)}
                            </span>
                          </Show>
                          <Show when={eintrag.gutschrift > 0}>
                            <span class="block font-normal font-sans text-[12px] text-muted-foreground">
                              {m.zeiten_gutschrift({ dauer: dauerText(eintrag.gutschrift) })}
                            </span>
                          </Show>
                        </Td>
                        <Td class="text-end font-mono text-muted-foreground tabular-nums">
                          <Show
                            when={eintrag.zeile.sollMinuten !== null}
                            fallback={<span class="font-sans">{m.soll_nicht_hinterlegt()}</span>}
                          >
                            <span dir="ltr">{dauer(eintrag.zeile.sollMinuten)}</span>
                          </Show>
                        </Td>
                        <Td>
                          <Hinweise zeile={eintrag.zeile} feiertag={eintrag.feiertag} />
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
