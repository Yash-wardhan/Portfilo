/**
 * The open road after a chapter. Nothing covers the town here: scrolling
 * through it drives the auto to the next stop (see ScrollController, [data-drive]).
 * Long on purpose: the ride should feel unhurried, about a screen and a half to two per leg.
 */
export function Road() {
  return <div data-drive aria-hidden className="h-[150svh] md:h-[180svh]" />;
}
