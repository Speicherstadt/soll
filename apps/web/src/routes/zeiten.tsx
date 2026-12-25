import { istTag, plusTage, type Tag, tagInBerlin } from "@soll/arbeitszeit";
import { Button, Icon } from "@soll/ui";
import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { ChevronLeft, ChevronRight } from "lucide";
import { createUniqueId, For, Loading, Show } from "solid-js";
import { abfrage, daten } from "../abfragen/abfrage.ts";
import { ressourcen } from "../abfragen/schluessel.ts";
import { feld } from "../einrichtung/stil.ts";
import { m } from "../paraglide/messages.js";
import { DatePicker } from "../rahmen/datePicker.tsx";
import { Fehler } from "../rahmen/karte.tsx";
import { Seite } from "../rahmen/seite.tsx";
import { aktuellerBetrieb } from "../sitzung/sitzung.ts";
import { ZeitenWechsler } from "../zeiten/ansichtWechsler.tsx";
import { ModellWahl } from "../zeiten/modellWahl.tsx";
import { personText } from "../zeiten/personText.ts";
import { tagQuelle } from "../zeiten/quelle.ts";
import { TagAnsicht } from "../zeiten/tagAnsicht.tsx";
import { WochenAnsicht } from "../zeiten/wochenAnsicht.tsx";

const hatRolle = (...rollen: string[]) =>
  (aktuellerBetrieb()?.rolle ?? "").split(",").some((rolle) => rollen.includes(rolle.trim()));

/** What the address names: the week instead of the day, the day, the person (#139) */
type Suche = {
  ansicht?: "woche" | undefined;
  datum?: Tag | undefined;
  person?: string | undefined;
};

/** A day of a person with its stamps; one's own times everyone corrects, another's owner and planner */
const Tagesinhalt = (props: { datum: Tag; nutzerId: string | undefined }) => {
  const quelle = tagQuelle(() => ({ datum: props.datum, nutzerId: props.nutzerId }));
  const eigene = () => {
    const ansicht = quelle.ansicht();
    return ansicht === null || ansicht.nutzerId === aktuellerBetrieb()?.nutzerId;
  };
  // one's own times everyone corrects; another's the owner and the planner (rollen.ts on the server)
  const darfKorrigieren = () => eigene() || hatRolle("inhaber", "planer");
  return (
    <Loading>
      <Fehler text={quelle.fehler() ? m.laden_fehler() : ""} />
      <Show when={quelle.ansicht() && quelle.stand()}>
        <TagAnsicht
          ansicht={quelle.ansicht() as NonNullable<ReturnType<typeof quelle.ansicht>>}
          stand={quelle.stand() as NonNullable<ReturnType<typeof quelle.stand>>}
          darfKorrigieren={darfKorrigieren()}
        />
      </Show>
    </Loading>
  );
};

/**
 * Zeiten: the times of a day or a week (#139). Everyone sees their own; owner, planner and payroll
 * choose a person, owner and planner correct with a reason, the owner assigns the working-time model
 * (S-304). Person, day and view stand in the address, so a row of the week or the month opens its day
 * and the way back keeps them.
 */
const Zeiten = () => {
  const id = createUniqueId();
  const suche = Route.useSearch();
  const navigate = useNavigate();
  const setze = (teil: Suche) =>
    // from the router's search, not the last render's: a quick second step keeps the first (person, then day)
    void navigate({ to: "/zeiten", search: (alt) => ({ ...alt, ...teil }), replace: true });
  /** from the day the router is at: the one on screen may still be the last while the next loads */
  const springe = (tage: number) =>
    void navigate({
      to: "/zeiten",
      search: (alt) => ({ ...alt, datum: plusTage(alt.datum ?? tagInBerlin(Date.now()), tage) }),
      replace: true,
    });
  const woche = () => suche().ansicht === "woche";
  const datum = () => suche().datum ?? tagInBerlin(Date.now());
  const nutzerId = () => suche().person;
  const gewaehlt = () => nutzerId() ?? aktuellerBetrieb()?.nutzerId ?? "";
  const personenAbfrage = abfrage(ressourcen.personen);
  const personen = () => daten(personenAbfrage.data)?.personen ?? [];
  const person = () => personen().find((p) => p.nutzerId === gewaehlt());
  const schritt = () => (woche() ? 7 : 1);
  return (
    <Seite titel={m.nav_zeiten()}>
      <ZeitenWechsler aktiv={woche() ? "woche" : "tag"} />
      <div class="flex flex-wrap items-end gap-3">
        <Loading>
          <Show when={personen().length > 0}>
            <div class="flex min-w-48 flex-col gap-1.5">
              <label for={`${id}-person`} class="font-medium">
                {m.zeiten_person()}
              </label>
              <select
                id={`${id}-person`}
                class={feld}
                value={gewaehlt()}
                onChange={(event) => setze({ person: event.currentTarget.value })}
              >
                <For each={personen()}>
                  {(person) => <option value={person.nutzerId}>{personText(person)}</option>}
                </For>
              </select>
            </div>
          </Show>
        </Loading>
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-datum`} class="font-medium">
            {m.zeiten_datum()}
          </label>
          <div class="flex items-center gap-1">
            <Button
              variant="icon"
              aria-label={woche() ? m.zeiten_vorwoche() : m.zeiten_vortag()}
              onClick={() => springe(-schritt())}
            >
              <Icon icon={ChevronLeft} class="rtl:rotate-180" />
            </Button>
            <DatePicker
              id={`${id}-datum`}
              value={datum()}
              onValue={(wert) => istTag(wert) && setze({ datum: wert })}
            />
            <Button
              variant="icon"
              aria-label={woche() ? m.zeiten_folgewoche() : m.zeiten_folgetag()}
              onClick={() => springe(schritt())}
            >
              <Icon icon={ChevronRight} class="rtl:rotate-180" />
            </Button>
          </div>
        </div>
        <Loading>
          {/* a model holds from today on, which no longer counts for who left or no longer stamps */}
          <Show when={hatRolle("inhaber") && !person()?.frueher && gewaehlt()}>
            {(nutzer) => <ModellWahl nutzerId={nutzer()} modellId={person()?.modellId ?? null} />}
          </Show>
        </Loading>
      </div>
      <Show when={woche()} fallback={<Tagesinhalt datum={datum()} nutzerId={nutzerId()} />}>
        <WochenAnsicht datum={datum()} nutzerId={nutzerId()} />
      </Show>
    </Seite>
  );
};

export const Route = createFileRoute("/zeiten")({
  component: Zeiten,
  validateSearch: (suche: Record<string, unknown>): Suche => ({
    ...(suche.ansicht === "woche" ? { ansicht: "woche" as const } : {}),
    ...(typeof suche.datum === "string" && istTag(suche.datum) ? { datum: suche.datum } : {}),
    ...(typeof suche.person === "string" && suche.person ? { person: suche.person } : {}),
  }),
});
