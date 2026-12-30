import { mkdirSync, writeFileSync } from "node:fs";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const buildVersion = process.env.GITHUB_SHA ?? new Date().toISOString();

const appVersionFile = {
  name: "write-app-version-file",
  apply: "build" as const,
  closeBundle() {
    const outputDir = path.resolve(__dirname, "dist");
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(path.join(outputDir, "version.json"), JSON.stringify({ version: buildVersion }));
  },
};

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(buildVersion),
  },
  plugins: [react(), tailwindcss(), viteSingleFile(), appVersionFile],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: [".e2b.app"],
    proxy: {
      "/api": { target: "http://127.0.0.1:8787", changeOrigin: true, ws: true },
    },
  },
});
