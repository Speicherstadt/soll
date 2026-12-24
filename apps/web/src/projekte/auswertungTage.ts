const mittag = (tag: string): number => Date.parse(`${tag}T12:00:00Z`);

const format = (sprache: string, felder: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(sprache, {
    timeZone: "UTC",
    day: "numeric",
    month: "numeric",
    ...felder,
  });

/**
 * A text without the invisible marks of direction that Intl puts into Arabic dates: where numbers
 * run left to right (a canvas, a legend) they would turn 18/12 into 1812/
 */
export const ohneRichtung = (text: string): string => text.replace(/[\u200e\u200f\u061c]/g, "");

/** A day as day and month, short enough for an axis */
export const achsenTag = (tag: string, sprache: string): string =>
  ohneRichtung(format(sprache, {}).format(mittag(tag)));

/** The days of a bar: one with its weekday, so a gap on a Sunday tells itself apart, or a span */
export const spanneText = (balken: { von: string; bis: string }, sprache: string): string => {
  const [beginn, ende] = [mittag(balken.von), mittag(balken.bis)];
  return beginn === ende
    ? format(sprache, { weekday: "short" }).format(beginn)
    : format(sprache, {}).formatRange(beginn, ende);
};
