import type { Fehlend, Ziel } from "./typen.ts";
import { PFAD } from "./typen.ts";

/** A person with the days a notice is about */
export type PersonTage = { name: string; zeitraeume: { von: string; bis: string }[] };

/** Persons with their days, each day as `tagText` writes it: "Eva Müller (8.10. – 9.10.; 12.10.)" */
export const personenTageText = (
  liste: readonly PersonTage[],
  tagText: (tag: string) => string,
): string =>
  liste
    .map(({ name, zeitraeume }) => {
      const tage = zeitraeume.map(({ von, bis }) =>
        von === bis ? tagText(von) : `${tagText(von)} – ${tagText(bis)}`,
      );
      return `${name} (${tage.join("; ")})`;
    })
    .join("; ");

/** What the business has to settle with the payroll office besides the file (docs/datev.md) */
export type Hinweise = {
  ohneModell: string[];
  ohneAuszahlung: string[];
  ohneAbwesenheit: PersonTage[];
  krankKorrigiert: PersonTage[];
};

export type Ergebnis =
  | ({ ok: true } & Hinweise)
  | { ok: false; fehlend: Fehlend[] }
  | { ok: false; grund: "netz" | "server" };

/** The file name the server gives in Content-Disposition */
export const dateinameAus = (kopf: string | null): string | null =>
  /filename="([^"]+)"/.exec(kopf ?? "")?.[1] ?? null;

/** The list in a header of the file (docs/datev.md, X-Soll-Ohne-…) */
export const listeAus = <T = string>(kopf: string | null): T[] =>
  kopf ? (JSON.parse(decodeURIComponent(kopf)) as T[]) : [];

/**
 * Fetches the file of a month and hands it to the browser as a download; a month that cannot be
 * exported comes back with what is "nicht hinterlegt"
 */
export const herunterladen = async (monat: string, ziel: Ziel): Promise<Ergebnis> => {
  let antwort: Response;
  try {
    antwort = await fetch(`${PFAD}/export?monat=${monat}&ziel=${ziel}`, {
      credentials: "same-origin",
    });
  } catch {
    return { ok: false, grund: "netz" };
  }
  if (antwort.status === 409) {
    const daten = (await antwort.json().catch(() => null)) as { fehlend?: Fehlend[] } | null;
    return { ok: false, fehlend: daten?.fehlend ?? [] };
  }
  if (!antwort.ok) return { ok: false, grund: "server" };
  const url = URL.createObjectURL(await antwort.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = dateinameAus(antwort.headers.get("content-disposition")) ?? "";
  link.click();
  // the browser takes the file after this turn; the address is freed once it has
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return {
    ok: true,
    ohneModell: listeAus(antwort.headers.get("x-soll-ohne-modell")),
    ohneAuszahlung: listeAus(antwort.headers.get("x-soll-ohne-auszahlung")),
    ohneAbwesenheit: listeAus<PersonTage>(antwort.headers.get("x-soll-ohne-abwesenheit")),
    krankKorrigiert: listeAus<PersonTage>(antwort.headers.get("x-soll-krank-korrigiert")),
  };
};
