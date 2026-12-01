import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNaira(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  return "₦" + n.toLocaleString("en-NG", { maximumFractionDigits: 0 });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "No deadline";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

export function parseSkills(raw: FormDataEntryValue | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of String(raw).split(",")) {
    const s = piece.trim().slice(0, 60);
    const key = s.toLowerCase();
    if (s && !seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out.slice(0, 20);
}

export function compensationLabel(type: string, amount: number | string): string {
  const v = formatNaira(amount);
  return type === "commission" ? `${v} per sale` : `${v} budget`;
}

export function opportunityTypeLabel(type: string): string {
  return type === "sales" ? "Campus Sales" : "Digital Service";
}
