/**
 * One takeover or deletion of an original file at a time (docs/loeschkonzept.md): the storage keeps a
 * file already there as it is, so without this a clean-up could delete it between a takeover finding
 * it and naming it in `importe`. One queue is enough: one process owns the data directory.
 */
export const mitOriginaldateien = (() => {
  const stand = { letzte: Promise.resolve() as Promise<unknown> };
  return <T>(arbeit: () => Promise<T>): Promise<T> => {
    const lauf = stand.letzte.then(arbeit);
    stand.letzte = lauf.catch(() => undefined);
    return lauf;
  };
})();
