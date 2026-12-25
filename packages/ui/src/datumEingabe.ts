/** What a date field takes while typing, in the form of the language, and the placeholder naming it */
import { datumGueltig, einheitName } from "./pickerDaten.ts";

type Teil = "day" | "month" | "year";

const pad = (text: string, laenge: number) => text.padStart(laenge, "0");

/** The parts of a numeric date in the language's order, with what stands between them */
const teile = (sprache: string) =>
  new Intl.DateTimeFormat(sprache, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  })
    .formatToParts(Date.UTC(2026, 11, 24, 12))
    // Arabic marks its separators right-to-left, the field itself runs left-to-right
    .map(({ type, value }) => ({ type, text: value.replace(/[\u200e\u200f]/g, "") }));

const istTeil = (typ: string): typ is Teil => ["day", "month", "year"].includes(typ);

/**
 * "TT.MM.JJJJ", "MM/DD/YYYY", "GG.AA.YYYY": the order of the language and the first letters of its
 * own words from Intl, so the component holds no text. A script without capitals joins its letters:
 * there the whole words stand, day first from the left as the digits are typed.
 */
export const datumPlatzhalter = (sprache: string): string => {
  const ohneGross = (text: string) =>
    text.toLocaleUpperCase(sprache) === text.toLocaleLowerCase(sprache);
  return teile(sprache)
    .map(({ type, text }) => {
      if (!istTeil(type)) return text;
      const name = einheitName(type, sprache);
      if (ohneGross(name)) return `\u200e${name}\u200e`;
      return name
        .slice(0, 1)
        .toLocaleUpperCase(sprache)
        .repeat(type === "year" ? 4 : 2);
    })
    .join("");
};

const ARABISCHE_ZIFFERN = "٠١٢٣٤٥٦٧٨٩";

const alsIso = (werte: { [T in Teil]?: string | undefined }): string | null => {
  const iso = `${werte.year}-${pad(werte.month ?? "", 2)}-${pad(werte.day ?? "", 2)}`;
  return datumGueltig(iso) === "" ? iso : null;
};

/**
 * The day of a typed text as YYYY-MM-DD, null while it is none: ISO and the German form with dots
 * in every language, else the order of the language, with its separator or as eight digits (the
 * number pad of an iPhone has no separator).
 */
export const datumLesen = (eingabe: string, sprache: string): string | null => {
  const text = eingabe
    .replace(/[\s\u200e\u200f]/g, "")
    .replace(/[٠-٩]/g, (ziffer) => String(ARABISCHE_ZIFFERN.indexOf(ziffer)));
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return datumGueltig(text) === "" ? text : null;
  const deutsch = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  if (deutsch) return alsIso({ day: deutsch[1], month: deutsch[2], year: deutsch[3] });
  const reihe = teile(sprache).filter(({ type }) => istTeil(type));
  const muster = (kurz: string) =>
    reihe.map(({ type }) => (type === "year" ? "(\\d{4})" : `(\\d{${kurz}})`));
  const treffer =
    new RegExp(`^${muster("1,2").join("/")}$`).exec(text) ??
    new RegExp(`^${muster("2").join("")}$`).exec(text);
  if (!treffer) return null;
  return alsIso(Object.fromEntries(reihe.map(({ type }, i) => [type, treffer[i + 1]])));
};
