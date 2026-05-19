import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Hosted M6 (VITE_DEMO_HOSTED) serves per-prospect configs as STATIC files via
// the wave-14 hosting-glue fetch (`/demos/<slug>/config.json`, gated by the
// edge middleware). Vite only copies `public/` → `dist/`; `demos/` lives at
// the repo root (it is also the LOCAL `import.meta.glob` source), so it is
// absent from the build output and the hosted fetch falls back to index.html
// (JSON.parse of `<!doctype …` fails). This build-only hook copies the demos
// tree into `dist/` so the hosted static fetch resolves. dev/serve + Vitest
// are unaffected (`apply:"build"`, `closeBundle` only). UNEXERCISED-B3
// hosting-glue gap surfaced on the first real M6 deploy.
const copyDemosToDist = {
  name: "copy-demos-to-dist",
  apply: "build" as const,
  closeBundle() {
    const src = resolve(__dirname, "demos");
    const dest = resolve(__dirname, "dist/demos");
    if (existsSync(src)) cpSync(src, dest, { recursive: true });
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), copyDemosToDist],

  base: "/",

  resolve: {
    alias: {
      // Match tsconfig.json paths exactly (§ AC7)
      "@": resolve(__dirname, "./src"),
      "@/modules": resolve(__dirname, "./src/modules"),
      "@/components": resolve(__dirname, "./src/components"),
      "@/scenes": resolve(__dirname, "./src/scenes"),
    },
  },

  build: {
    target: "es2022",
  },

  // Vitest config block — referenced by B-5 test harness (vitest.setup.ts
  // is authored at B-5; tolerated by Vitest until test run).
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
    // Exclude Playwright e2e specs — they are run by `playwright test`, not Vitest.
    exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
  },
});
