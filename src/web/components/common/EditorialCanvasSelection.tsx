import { createContext, useContext, type HTMLAttributes } from "react";
import { nativeCanvasHit } from "./nativeCanvasHit";

type MarkerProps = HTMLAttributes<HTMLElement> & { "data-ef-native-selection"?: string };
export const EditorialCanvasSelection = createContext<{
  markers: Partial<Record<string, string>>;
  select(marker: string | null): boolean;
} | null>(null);

export function useEditorialCanvasMarker() {
  const selection = useContext(EditorialCanvasSelection);
  return (key: string, label: string): MarkerProps => {
    const nodeId = selection?.markers[key];
    if (!selection || !nodeId) return {};
    return {
      "data-ef-native-selection": nodeId, tabIndex: 0,
      "aria-label": label, "aria-keyshortcuts": "Enter Space",
      onClick: event => {
        if (!event.defaultPrevented && event.button === 0)
          selection.select(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", false));
      },
      onKeyDown: event => {
        if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ") &&
            selection.select(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", true)))
          event.preventDefault();
      },
    };
  };
}
