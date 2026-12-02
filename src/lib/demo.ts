// Demo accounts created by `npm run seed`. The shared password comes from
// DEMO_USER_PASSWORD (server side only). These are for demos, not production.

export type DemoKey =
  | "glowskin"
  | "campusbites"
  | "technova"
  | "emmanuel"
  | "sarah"
  | "daniel"
  | "grace"
  | "tobi"
  | "amaka";

export interface DemoAccount {
  key: DemoKey;
  role: "student" | "business";
  email: string;
  name: string;
  label: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { key: "glowskin", role: "business", email: "glowskin@demo.linkr.app", name: "GlowSkin", label: "GlowSkin" },
  { key: "campusbites", role: "business", email: "campusbites@demo.linkr.app", name: "CampusBites", label: "CampusBites" },
  { key: "technova", role: "business", email: "technova@demo.linkr.app", name: "TechNova", label: "TechNova" },
  { key: "emmanuel", role: "student", email: "emmanuel@demo.linkr.app", name: "Emmanuel Adeyemi", label: "Emmanuel" },
  { key: "sarah", role: "student", email: "sarah@demo.linkr.app", name: "Sarah Okafor", label: "Sarah" },
  { key: "daniel", role: "student", email: "daniel@demo.linkr.app", name: "Daniel Bello", label: "Daniel" },
  { key: "grace", role: "student", email: "grace@demo.linkr.app", name: "Grace Nwosu", label: "Grace" },
  { key: "tobi", role: "student", email: "tobi@demo.linkr.app", name: "Tobi Adebayo", label: "Tobi" },
  { key: "amaka", role: "student", email: "amaka@demo.linkr.app", name: "Amaka Eze", label: "Amaka" },
];

/**
 * Shared password of the seeded demo accounts. Server only: it is read from the
 * environment at runtime and never hard-coded, so it is not bundled into the build.
 */
export function demoPassword(): string | null {
  const value = process.env.DEMO_USER_PASSWORD?.trim();
  return value ? value : null;
}

export function getDemoAccount(key: string): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((a) => a.key === key);
}

export function demoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}
