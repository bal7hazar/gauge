import path from "node:path";
import react from "@vitejs/plugin-react";
/// <reference types="vitest/config" />
import { defineConfig } from "vite";

// On GitHub Pages the app is served from https://<user>.github.io/gauge/,
// so production assets must be prefixed with the repo name. In dev we serve
// from the root. Override with VITE_BASE if the repo is renamed or deployed
// under a custom domain.
const BASE = process.env.VITE_BASE ?? "/gauge/";

export default defineConfig(({ command }) => ({
  base: command === "build" ? BASE : "/",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
}));
