/**
 * demo.ts
 *
 * CLI runner for `pnpm run demo -- --customer=<slug>`.
 *
 * Parses --customer=<slug> (or --customer <slug>) from argv,
 * sets VITE_DEMO_CUSTOMER in process.env, then starts the Vite
 * dev server programmatically so the env var is visible to Vite's
 * loadEnv before any config is evaluated.
 *
 * Default slug: _default (no --customer flag given).
 * Unknown slug: not validated here — the config-loader renders a
 * friendly not-found placeholder at runtime.
 */

/**
 * parseCustomerSlug — extract the --customer flag value from argv.
 *
 * Exported for unit-testing (B-5 verify); behaviour is unchanged.
 *
 * @param argv - The argument vector (typically process.argv.slice(2)).
 * @returns The customer slug, or "_default" when the flag is absent.
 */
export function parseCustomerSlug(argv: string[]): string {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) continue;

    // --customer=<slug>
    if (arg.startsWith("--customer=")) {
      return arg.slice("--customer=".length);
    }

    // --customer <slug>
    if (arg === "--customer") {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("-")) {
        return next;
      }
    }
  }
  return "_default";
}

// Guard: only boot the Vite server when this file is the entry point.
// ES module equivalent of Node's `if (require.main === module)`.
// This prevents the server from starting when the module is imported
// by the test suite (B-5 verify) or any other importer.
if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href) {
  const { createServer } = await import("vite");

  const slug = parseCustomerSlug(process.argv.slice(2));
  process.env.VITE_DEMO_CUSTOMER = slug;

  console.log(`[demo] customer=${slug}`);

  const server = await createServer();
  await server.listen();
  server.printUrls();
}
