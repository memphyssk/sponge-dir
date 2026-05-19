import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { ConfigLoaderProvider } from "@/modules/config-loader";
import { slugFromToken } from "@/modules/telemetry-ingest";
import "./index.css";
import { router } from "./router";

// Provider/slug seam (local `pnpm run demo` contract preserved byte-identical).
//   Local dev: build-time VITE_DEMO_CUSTOMER (set by scripts/demo.ts), → "_default".
//   Hosted (VITE_DEMO_HOSTED): the slug is NOT a build-time constant — it is
//   derived at RUNTIME from the per-link token in the entry URL (the wave-14
//   hosted/vanity-URL design; the token is `<slugB64url>.<rand>.<mac>`, decoded
//   by the wave-15 non-crypto slugFromToken). Falls back to a `/<slug>` path
//   segment, then "_default". UNEXERCISED-B3 hosted slug-resolution surfaced on
//   the first real M6 deploy (build-time _default → cross-slug 401 vs token).
function resolveSlug(): string {
  if (import.meta.env.VITE_DEMO_HOSTED && typeof window !== "undefined") {
    const token = new URLSearchParams(window.location.search).get("token");
    const fromToken = token ? slugFromToken(token) : null;
    if (fromToken) return fromToken;
    const seg = window.location.pathname.split("/").filter(Boolean)[0];
    if (seg && seg !== "index.html") return seg;
  }
  return import.meta.env.VITE_DEMO_CUSTOMER ?? "_default";
}
const slug = resolveSlug();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found in index.html");
}

createRoot(rootElement).render(
  <StrictMode>
    <ConfigLoaderProvider slug={slug}>
      <RouterProvider router={router} />
    </ConfigLoaderProvider>
  </StrictMode>,
);
