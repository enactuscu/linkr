import { redirect } from "next/navigation";

/** Only allow redirects to paths inside the given area (prevents open redirects). */
export function safeReturnTo(value: FormDataEntryValue | null, area: "/student" | "/business", fallback: string): string {
  const v = String(value ?? "");
  if (v.startsWith(area) && !v.startsWith("//") && !v.includes("://")) return v;
  return fallback;
}

/** Redirects back to a page with a one-off message in the query string. */
export function flashRedirect(to: string, kind: "ok" | "error", message: string): never {
  const [path, existing] = to.split("?");
  const params = new URLSearchParams(existing ?? "");
  params.delete("ok");
  params.delete("error");
  params.delete("new");
  params.set(kind, message.slice(0, 200));
  redirect(`${path}?${params.toString()}`);
}
