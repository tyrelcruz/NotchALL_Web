import boxes from "./focus.json";

/** The captures' screen, in points. */
export const SCREEN_W = 1080, SCREEN_H = 560;
const PAD_X = 28, PAD_Y = 28;

/** Where the notch is in a capture: left, top, right, bottom, in screen points. */
export type Box = [number, number, number, number];
/** The part of the screen a card shows: centred on the notch, from the top edge down. */
export type Crop = { half: number; bottom: number };

/**
 * Where the notch is in a capture's plain version (public/shots/notch, measured by tools/capture/focus.mjs), or null
 * when there is no plain version: the share captures need the whole screen, since the light runs around its edges.
 */
export function focusOf(src: string): Box | null {
  return ((boxes as Record<string, number[] | null>)[src] as Box | undefined) ?? null;
}

/**
 * One crop that holds the notch of every one of these captures (so switching between them never moves it), or null if
 * any of them has no plain version.
 */
export function cropFor(srcs: string[]): Crop | null {
  const all = srcs.map(focusOf);
  if (!all.every((b): b is Box => b !== null)) return null;
  const half = Math.max(...all.map(([x0, , x1]) => Math.max(SCREEN_W / 2 - x0, x1 - SCREEN_W / 2))) + PAD_X;
  return { half: Math.min(half, SCREEN_W / 2), bottom: Math.min(Math.max(...all.map((b) => b[3])) + PAD_Y, SCREEN_H) };
}
