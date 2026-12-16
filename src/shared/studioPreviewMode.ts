import type { RuntimeViewState } from "./pageGraph";

export type StudioPreviewMode = "component" | "sandbox" | "native" | "simulation" | "experimental" | "composition" | "custom";

export function resolveStudioPreviewMode(input: {
  componentComparison: boolean;
  sandbox: boolean;
  native: boolean;
  nativeAvailable: boolean;
  builtIn: boolean;
  explicitComposition: boolean;
  runtimeState: RuntimeViewState;
}): StudioPreviewMode {
  if (input.componentComparison) return "component";
  if (input.sandbox) return "sandbox";
  if (input.runtimeState !== "default") return "simulation";
  if (input.native) return "native";
  if (input.explicitComposition) return "experimental";
  if (input.nativeAvailable) return "simulation";
  return input.builtIn ? "composition" : "custom";
}
