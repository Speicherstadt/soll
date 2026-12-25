import { createEffect, createMemo } from "solid-js";

/**
 * Runs `onWechsel` each time `wert` is another one than before, never for the first. A component,
 * so that a `wert` from a query is read under the `<Loading>` it stands in.
 */
export const BeiWechsel = (props: { wert: string; onWechsel: () => void }) => {
  // effects never compare, the memo does: the same value read again is no change
  const wert = createMemo(() => props.wert);
  createEffect(
    () => wert(),
    () => {
      // no return: Solid would take it for a cleanup
      props.onWechsel();
    },
    { defer: true },
  );
  return null;
};
