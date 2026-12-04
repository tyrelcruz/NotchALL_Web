import type { Box } from "@/components/media/Screen";
import boxes from "./focus.json";

/**
 * Where the notch is in a capture's plain version (public/shots/notch, measured by tools/capture/focus.mjs), or null
 * when there is no plain version: the share captures need the whole screen, since the light runs around its edges.
 */
export function focusOf(src: string): Box | null {
  return ((boxes as Record<string, number[] | null>)[src] as Box | undefined) ?? null;
}
