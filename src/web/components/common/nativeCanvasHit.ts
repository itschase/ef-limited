import { createContext } from "react";

/** Enable canvas markers and keyboard targets exclusively in editable native frames. */
export const NativeCanvasSelectionContext = createContext<((marker: string | null) => boolean) | null>(null);

type CanvasMarker = "data-ef-native-selection" | "data-native-history-node";

const interactive = "a,button,input,select,textarea,summary,label,[contenteditable='true'],[role='button'],[role='tab'],[role='link'],[role='switch'],[role='combobox'],[role='menuitem']";

/** The elements belong to the iframe's realm; their attributes are editor-only. */
export function nativeCanvasHit(target: EventTarget | null, boundary: HTMLElement, marker: CanvasMarker, keyboard: boolean): string | null {
  const el = target as Element | null;
  if (!el?.closest || el.closest(interactive)) return null;
  const anchor = el.closest("[" + marker + "]");
  if (!anchor || !boundary.contains(anchor) || (keyboard && anchor !== el)) return null;
  return anchor.getAttribute(marker);
}
