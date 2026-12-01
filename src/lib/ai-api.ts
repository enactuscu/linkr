"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

/**
 * Calls the LINKR AI service (deployed separately on Railway) from the browser.
 * The user's Supabase access token is sent so the service can act as them.
 *
 * NEXT_PUBLIC_API_URL is the service's public URL, e.g. https://linkr-ai.up.railway.app
 * (defaults to http://localhost:4000 for `npm run dev:api`).
 */
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

let browserClient: ReturnType<typeof createBrowserClient> | null = null;
function supabase() {
  browserClient ??= createBrowserClient(supabaseUrl(), supabaseAnonKey());
  return browserClient;
}

export async function callAiService<T = unknown>(
  path: "/ai/match-students" | "/ai/recommend-opportunities",
  body: unknown,
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const {
    data: { session },
  } = await supabase().auth.getSession();
  if (!session) {
    return { ok: false, status: 401, data: { error: "Your session has expired. Please sign in again." } as T & { error?: string } };
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: "Could not reach the AI service. Please try again shortly." } as T & { error?: string },
    };
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { ok: res.ok, status: res.status, data };
}
