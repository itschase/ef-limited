import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef } from "react";
import type { StudioDisclosureId, StudioDisclosures } from "../../../shared/studioWorkspacePreferences";

export const StudioDisclosureContext = createContext<{
  values?: StudioDisclosures;
  onDisclosure: (id: StudioDisclosureId, open: boolean) => void;
} | null>(null);

export const StudioInspectorDisclosure = forwardRef<HTMLDetailsElement,
  Omit<ComponentPropsWithoutRef<"details">, "open" | "onToggle"> & { disclosureId: StudioDisclosureId }
>(function StudioInspectorDisclosure({ disclosureId, ...props }, ref) {
  const context = useContext(StudioDisclosureContext);
  const open = context ? context.values?.[disclosureId] ?? false : undefined;
  return <details {...props} ref={ref} open={open} onToggle={event => {
    if (event.target !== event.currentTarget) return;
    const actual = event.currentTarget.open;
    if (actual !== open) context?.onDisclosure(disclosureId, actual);
  }} />;
});
