import type { CsvRolle } from "@soll/import";
import { Button, Icon, Table, Tbody, Td, Th, Thead, Tr } from "@soll/ui";
import { KeyRound } from "lucide";
import { createSignal, For, Loading, Show } from "solid-js";
import type { mitgliederRouten } from "../../../server/src/routes/mitglieder.ts";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { type Daten, PFAD, ressourcen } from "../abfragen/schluessel.ts";
import { anfrage, route } from "../api.ts";
import { LinkFeld } from "../einrichtung/linkFeld.tsx";
import { ROLLEN_NAMEN } from "../einrichtung/namen.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";

type Mitglied = Daten<typeof ressourcen.mitglieder>["mitglieder"][number];

/** A link to reset a member's password, shown once (#208) */
const passwortLink = (nutzerId: string) =>
  route<typeof mitgliederRouten, "/:nutzerId/passwortlink", "$post">(
    `${PFAD.mitglieder}/${nutzerId}/passwortlink`,
  );

/** Better Auth joins several roles by commas (its parseRoles) */
const rollenText = (rolle: string) =>
  rolle
    .split(",")
    .map((r) => ROLLEN_NAMEN[r.trim() as CsvRolle]?.() ?? r)
    .join(", ");

const fehlerText = (fehler: string, name: string): string => {
  if (fehler === "netz") return m.fehler_netz();
  if (fehler === "nicht_ueber_betrieb") return m.passwort_nicht_ueber_betrieb({ name });
  return m.fehler_speichern();
};

/**
 * The business's people. The owner helps someone who forgot their password with a link; for their own
 * account there is "change password", and the server refuses everyone else
 */
export const PersonenListe = (props: { inhaber: boolean }) => {
  const abgefragt = abfrage(ressourcen.mitglieder);
  const mitglieder = () => daten(abgefragt.data)?.mitglieder ?? [];
  const [link, setLink] = createSignal<{ name: string; link: string } | null>(null);
  const [fehler, setFehler] = createSignal("");
  const [arbeitet, setArbeitet] = createSignal(false);
  const zuruecksetzen = async ({ nutzerId, name }: Mitglied) => {
    // a second click would end the link of the first
    if (arbeitet()) return;
    setArbeitet(true);
    const antwort = await anfrage(passwortLink(nutzerId), { method: "POST" });
    setArbeitet(false);
    setLink(antwort.ok ? { name, link: antwort.daten.link } : null);
    setFehler(antwort.ok ? "" : fehlerText(antwort.fehler, name));
  };
  return (
    <>
      <Table beschriftung={m.personen_titel()}>
        <Thead>
          <Tr>
            <Th>{m.person_name()}</Th>
            <Th>{m.person_rolle()}</Th>
            <Show when={props.inhaber}>
              <Th>
                <span class="sr-only">{m.spalte_aktionen()}</span>
              </Th>
            </Show>
          </Tr>
        </Thead>
        <Tbody>
          <Loading>
            <For each={mitglieder()} keyed={(mitglied) => mitglied.nutzerId}>
              {(mitglied) => (
                <Tr>
                  <Td>{mitglied().name}</Td>
                  <Td>{rollenText(mitglied().rolle)}</Td>
                  <Show when={props.inhaber}>
                    <Td class="py-1 text-end">
                      <Show when={mitglied().nutzerId !== aktuellerBetrieb()?.nutzerId}>
                        <Button
                          variant="outline"
                          aria-label={m.passwort_zuruecksetzen_fuer({ name: mitglied().name })}
                          disabled={arbeitet()}
                          onClick={() => zuruecksetzen(mitglied())}
                        >
                          {/* on a phone the words would push the names out of the table */}
                          <Icon icon={KeyRound} class="sm:hidden" />
                          <span class="max-sm:hidden">{m.passwort_zuruecksetzen()}</span>
                        </Button>
                      </Show>
                    </Td>
                  </Show>
                </Tr>
              )}
            </For>
          </Loading>
        </Tbody>
      </Table>
      <Fehler text={fehler()} />
      <Show when={link()}>
        {(neu) => (
          <div class="flex flex-col gap-2 rounded-lg border border-border p-3">
            <p role="status">{m.passwort_link_text({ name: neu().name })}</p>
            <LinkFeld name={neu().name} link={neu().link} />
          </div>
        )}
      </Show>
    </>
  );
};
