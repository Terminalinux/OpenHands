import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  root: resolve("studio"),
  publicDir: false,
  resolve: { alias: { "#": resolve("src") } },
  plugins: [react()],
  build: {
    outDir: resolve("studio-build"),
    emptyOutDir: true,
    target: "es2022",
  },
});
