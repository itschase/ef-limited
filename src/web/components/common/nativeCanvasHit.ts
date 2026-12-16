import { createContext, type HTMLAttributes } from "react";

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

/** Attach an editor-only target without hijacking nested native control events. */
export function nativeCanvasAnchor(marker: string, select: (marker: string | null) => boolean):
  HTMLAttributes<HTMLElement> & { "data-ef-native-selection": string } {
  const attr = "data-ef-native-selection";
  return {
    [attr]: marker,
    tabIndex: 0,
    "aria-keyshortcuts": "Enter Space",
    onClick(event) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (nativeCanvasHit(event.target, event.currentTarget, attr, false) === marker && select(marker)) event.stopPropagation();
    },
    onKeyDown(event) {
      if (event.defaultPrevented || (event.key !== "Enter" && event.key !== " ")) return;
      if (nativeCanvasHit(event.target, event.currentTarget, attr, true) === marker && select(marker)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
