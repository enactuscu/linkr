function isReal(value: string | undefined): value is string {
  return !!value && value.trim() !== "" && !/YOUR-/i.test(value);
}

/** True when real (non-placeholder) Supabase credentials are present. */
export function supabaseConfigured(): boolean {
  return isReal(process.env.NEXT_PUBLIC_SUPABASE_URL) && isReal(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function adminConfigured(): boolean {
  return supabaseConfigured() && isReal(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function geminiConfigured(): boolean {
  return isReal(process.env.GEMINI_API_KEY);
}

export const supabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL as string;
export const supabaseAnonKey = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;
