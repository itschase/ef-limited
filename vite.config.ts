import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function excludePlanningAssetsFromDist() {
  const outDir = path.resolve(import.meta.dirname, "dist/client");
  return {
    name: "exclude-planning-assets-from-dist",
    closeBundle() {
      const aistudioOut = path.join(outDir, "assets", "aistudio");
      if (!fs.existsSync(aistudioOut)) return;
      for (const entry of fs.readdirSync(aistudioOut)) {
        if (entry.toLowerCase().endsWith(".md")) {
          fs.rmSync(path.join(aistudioOut, entry), { force: true });
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), excludePlanningAssetsFromDist()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src/web"),
    },
  },
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    sourcemap: false,
  },
});
