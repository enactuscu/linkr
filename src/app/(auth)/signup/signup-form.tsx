"use client";

import { useActionState, useState } from "react";
import { Building2, GraduationCap, Loader2 } from "lucide-react";
import { signUp, type AuthState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

const initial: AuthState = {};

export function SignupForm({ defaultRole }: { defaultRole: "student" | "business" }) {
  const [role, setRole] = useState<"student" | "business">(defaultRole);
  const [state, action, pending] = useActionState(signUp, initial);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="role" value={role} />

      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="I am a">
        {(
          [
            { value: "student", label: "Student", Icon: GraduationCap, hint: "Find opportunities" },
            { value: "business", label: "Business", Icon: Building2, hint: "Hire student talent" },
          ] as const
        ).map(({ value, label, Icon, hint }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            onClick={() => setRole(value)}
            className={cn(
              "rounded-xl border p-4 text-left transition-all",
              role === value ? "border-brand bg-brand/10 shadow-glow" : "border-white/10 hover:border-white/25",
            )}
          >
            <Icon className={cn("h-5 w-5", role === value ? "text-brand" : "text-muted")} />
            <p className="mt-2 font-semibold">{label}</p>
            <p className="text-xs text-muted">{hint}</p>
          </button>
        ))}
      </div>

      {state.error ? (
        <div className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300" role="alert">
          {state.error}
        </div>
      ) : null}
      {state.message ? (
        <div className="rounded-xl border border-brand/30 bg-brand/10 px-4 py-3 text-sm text-brand" role="status">
          {state.message}
        </div>
      ) : null}

      <Field label="Your name" htmlFor="full_name">
        <Input id="full_name" name="full_name" required placeholder="Emmanuel Adeyemi" autoComplete="name" />
      </Field>

      {role === "student" ? (
        <Field label="University" htmlFor="university">
          <Input id="university" name="university" placeholder="Covenant University" />
        </Field>
      ) : (
        <Field label="Business name" htmlFor="business_name">
          <Input id="business_name" name="business_name" required placeholder="GlowSkin" />
        </Field>
      )}

      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 8 characters.">
        <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      </Field>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
