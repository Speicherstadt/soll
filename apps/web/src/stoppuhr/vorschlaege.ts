import type { FruehereNotiz } from "./typen.ts";

/** More than these would hide the form on a phone */
const HOECHSTENS = 5;

/**
 * The earlier notes that contain what is typed, those of the chosen order first, else as they come
 * (newest first), each once. Nothing for an empty field, and not the very text typed.
 */
export const notizVorschlaege = (
  notizen: readonly FruehereNotiz[],
  projektId: string | null,
  text: string,
): string[] => {
  const getippt = text.trim();
  if (getippt === "") return [];
  const passend = notizen.filter(
    ({ notiz }) =>
      notiz !== getippt && notiz.toLocaleLowerCase().includes(getippt.toLocaleLowerCase()),
  );
  const geordnet = [
    ...passend.filter((eintrag) => eintrag.projektId === projektId),
    ...passend.filter((eintrag) => eintrag.projektId !== projektId),
  ];
  return [...new Set(geordnet.map(({ notiz }) => notiz))].slice(0, HOECHSTENS);
};
