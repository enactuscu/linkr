/**
 * CORS for the AI service.
 *
 * ALLOWED_ORIGINS is a comma-separated list of exact origins, e.g.
 *   https://linkr.netlify.app,http://localhost:3000
 * A "*" inside an entry matches one subdomain label, so Netlify deploy previews can be allowed with
 *   https://*--linkr.netlify.app
 */
export function parseAllowedOrigins(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function matches(origin: string, pattern: string): boolean {
  if (!pattern.includes("*")) return origin === pattern;
  const escaped = pattern.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${escaped.join("[a-z0-9-]+")}$`, "i").test(origin);
}

export function isAllowedOrigin(origin: string | undefined, allowed: string[]): origin is string {
  return !!origin && allowed.some((p) => matches(origin, p));
}

export function corsHeaders(origin: string | undefined, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin" };
  if (isAllowedOrigin(origin, allowed)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Max-Age"] = "600";
  }
  return headers;
}
