import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Vite copies public/ to the Worker asset bundle without requiring imports.
const privateScratchAssets = path.resolve(import.meta.dirname, "public", "assets", "aistudio");
if (existsSync(privateScratchAssets)) {
  throw new Error("Private AI Studio scratch assets must not be placed in the public asset tree.");
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/docs/**"] } },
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
