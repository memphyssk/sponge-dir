/**
 * RouteError — branded fallback for unknown/errored routes.
 *
 * Used as `errorElement` on the root route and as the `* catch-all` element.
 * Catches react-router render-time throws via `useRouteError` and renders a
 * minimal zinc/off-white Sponge-branded "Scene not found" screen with a link
 * back to the Launcher.
 *
 * FIX 1 (B-6): errorElement + catch-all (branded, no react-router default page).
 */
import { Link, useRouteError } from "react-router-dom";

export default function RouteError() {
  const error = useRouteError();
  const isNotFound =
    error == null ||
    (typeof error === "object" &&
      "status" in error &&
      (error as { status: number }).status === 404);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-zinc-50 text-zinc-900 px-6">
      <div className="max-w-sm w-full flex flex-col gap-6">
        {/* Sponge wordmark */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-zinc-900 rounded-[5px] flex items-center justify-center text-white font-bold text-base">
            S
          </div>
          <span className="font-semibold text-zinc-700 tracking-tight">Sponge Demo</span>
        </div>

        {/* Divider */}
        <div className="h-px bg-zinc-200" />

        {/* Message */}
        <div className="flex flex-col gap-2">
          <p className="text-[22px] font-semibold tracking-tight text-zinc-900 leading-snug">
            {isNotFound ? "Scene not found" : "Something went wrong"}
          </p>
          <p className="text-[13px] text-zinc-500 leading-relaxed">
            {isNotFound
              ? "This URL doesn't match any demo scene. Use the link below to return to the Launcher."
              : "A render error occurred in this scene. Return to the Launcher to try again."}
          </p>
        </div>

        {/* Back link */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2 transition-colors"
        >
          ← Back to Launcher
        </Link>
      </div>
    </div>
  );
}
