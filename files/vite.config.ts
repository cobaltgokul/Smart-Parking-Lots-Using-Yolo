import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The real folder path, so the app also runs from mapped drives (X: pointing to another folder).
const root = realpathSync.native(fileURLToPath(new URL(".", import.meta.url)));

export default defineConfig({
  root,
  plugins: [react()],
  server: { port: 8080 },
  resolve: { alias: { "@": `${root}/src` } },
});
