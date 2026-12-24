import type { Daten, ressourcen } from "../abfragen/schluessel.ts";
import type { Antwort } from "../api.ts";

/** Everyone's month as GET /api/v1/arbeitszeit/monat/uebersicht returns it (#213) */
export type Uebersicht = Daten<typeof ressourcen.monatsuebersicht>;
export type PersonStand = Uebersicht["personen"][number];

type Person = Pick<PersonStand, "nutzerId" | "name">;

/** What became of one person's month: closed, with what the mail did, or why not */
export type Abgearbeitet = Person & ({ ok: true; mail: string } | { ok: false; fehler: string });

/**
 * Closes the months one after another, each with its own request, exactly as one alone: whichever is
 * refused leaves the others closed. `weiter` hears how many are done and says whether to go on.
 */
export const nacheinander = async (
  personen: readonly Person[],
  eine: (nutzerId: string) => Promise<Antwort<{ mail: string }>>,
  weiter: (fertig: number) => boolean,
): Promise<Abgearbeitet[]> => {
  const ergebnis: Abgearbeitet[] = [];
  for (const { nutzerId, name } of personen) {
    if (!weiter(ergebnis.length)) break;
    const antwort = await eine(nutzerId);
    ergebnis.push(
      antwort.ok
        ? { nutzerId, name, ok: true, mail: antwort.daten.mail }
        : { nutzerId, name, ok: false, fehler: antwort.fehler },
    );
  }
  return ergebnis;
};

/** Whose time sheet did not go out by mail, by what happened to it */
export const ohneMail = (ergebnis: readonly Abgearbeitet[]): Map<string, string[]> =>
  ergebnis.reduce(
    (nach, eintrag) =>
      eintrag.ok && eintrag.mail !== "gesendet"
        ? nach.set(eintrag.mail, [...(nach.get(eintrag.mail) ?? []), eintrag.name])
        : nach,
    new Map<string, string[]>(),
  );
