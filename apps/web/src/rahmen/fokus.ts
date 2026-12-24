/**
 * Runs a write whose own button may go with it. If it took the focus along, `ziel` gets it: the
 * keyboard goes on at the next step, not at the top of the page. Resolves with the write's result.
 */
export const mitFokus = async <T>(
  schreiben: () => Promise<T>,
  ziel: () => HTMLElement | null,
): Promise<T> => {
  const hatte = document.activeElement !== document.body;
  const ergebnis = await schreiben();
  if (hatte && document.activeElement === document.body) ziel()?.focus({ preventScroll: true });
  return ergebnis;
};
