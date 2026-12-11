import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  define: { __BUILD__: JSON.stringify(process.env.GITHUB_RUN_NUMBER || "dev") },
  build: { outDir: "dist", target: "es2020", chunkSizeWarningLimit: 2500 },
  server: { host: true },
});
