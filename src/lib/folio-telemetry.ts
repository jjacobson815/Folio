/** The installed Vercel Analytics / Speed Insights wrappers use these default routes.
 * V2 can also receive exact deployment-generated paths in client config.
 */
export const DEFAULT_TELEMETRY_PATHS = [
  "/_vercel/insights/script.js",
  "/_vercel/insights/view",
  "/_vercel/insights/event",
  "/_vercel/speed-insights/script.js",
  "/_vercel/speed-insights/vitals",
] as const;

const reserved = new Set(["api", "hub", "login", "demos", "folio", "create", "refunds", "privacy", "_next", "_vercel"]);

function namespace(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,100}$/.test(value) && !reserved.has(value.toLowerCase());
}

function objectRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/** Read only specific same-origin generated endpoint values. Never allow a general prefix,
 * an application/API route, an external URL, or path traversal from a config string.
 */
export function telemetryPaths(config: string | undefined, basePath: string | undefined): ReadonlySet<string> {
  const paths = new Set<string>(DEFAULT_TELEMETRY_PATHS);
  let parsed: Record<string, unknown> = {};
  if (config) {
    try { parsed = objectRecord(JSON.parse(config)); } catch { /* invalid config: defaults only */ }
  }
  const analytics = objectRecord(parsed.analytics);
  const speed = objectRecord(parsed.speedInsights);

  function addConfigured(value: unknown, suffix: string) {
    if (typeof value !== "string") return;
    const pieces = value.split("/");
    // Vercel v2 supplies /<unique-path>/<endpoint>, as documented.
    if (pieces.length === 3 && pieces[0] === "" && namespace(pieces[1] ?? "") && pieces[2] === suffix) paths.add(value);
  }

  addConfigured(analytics.scriptSrc, "script.js");
  addConfigured(analytics.viewEndpoint, "view");
  addConfigured(analytics.eventEndpoint, "event");
  addConfigured(analytics.sessionEndpoint, "session");
  addConfigured(speed.scriptSrc, "script.js");
  addConfigured(speed.endpoint, "vitals");

  // The Next wrappers also accept an observability base path for these exact legacy suffixes.
  const base = (basePath ?? "").replace(/^\//, "").replace(/\/$/, "");
  if (namespace(base)) {
    for (const suffix of ["insights/script.js", "insights/view", "insights/event", "speed-insights/script.js", "speed-insights/vitals"]) {
      paths.add("/" + base + "/" + suffix);
    }
  }
  return paths;
}
