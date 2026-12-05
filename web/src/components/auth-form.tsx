"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { getDictionary, type Locale } from "@/lib/i18n";
import { loginSchema, registerSchema } from "@/lib/validation";
import { btn, field } from "./ui/styles";

type Mode = "login" | "register";
type Errors = Partial<Record<"name" | "email" | "password", string>>;

export function AuthForm({ locale, mode }: { locale: Locale; mode: Mode }) {
  const dict = getDictionary(locale);
  const t = dict.auth;
  const router = useRouter();
  const search = useSearchParams();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);

  const next = search.get("next");
  const target = next && next.startsWith(`/${locale}/`) && !next.startsWith("//") ? next : `/${locale}/dashboard`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = mode === "register" ? registerSchema.safeParse(values) : loginSchema.safeParse(values);
    if (!parsed.success) {
      const fe: Errors = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof Errors;
        if (!fe[k]) fe[k] = issue.message;
      }
      setErrors(fe);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await res.json().catch(() => null)) as { error?: string; fields?: Record<string, string[]> } | null;
      if (!res.ok) {
        if (body?.fields) setErrors(Object.fromEntries(Object.entries(body.fields).map(([k, v]) => [k, v[0]])) as Errors);
        throw new Error(body?.error ?? dict.errors.generic);
      }
      toast.success(t.welcome);
      router.replace(target);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof TypeError ? dict.errors.network : (err as Error).message);
      setPending(false);
    }
  }

  const input = (key: keyof Errors, label: string, type: string, autoComplete: string, hint?: string) => (
    <div>
      <label htmlFor={`auth-${key}`} className={field.label}>
        {label}
      </label>
      <input
        id={`auth-${key}`}
        type={type}
        autoComplete={autoComplete}
        value={values[key]}
        onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
        aria-invalid={errors[key] ? true : undefined}
        className={field.input}
      />
      {errors[key] ? <span className={field.error}>{errors[key]}</span> : hint && <span className="mt-1.5 block text-caption text-body">{hint}</span>}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {mode === "register" && input("name", t.name, "text", "name")}
      {input("email", t.email, "email", "email")}
      {input("password", t.password, "password", mode === "register" ? "new-password" : "current-password", mode === "register" ? t.passwordHint : undefined)}
      <button type="submit" disabled={pending} className={`${btn.base} ${btn.primary} w-full`}>
        {mode === "register" ? t.register : t.login}
      </button>
      <p className="text-center text-b4 text-body">
        {mode === "register" ? t.haveAccount : t.noAccount}{" "}
        <Link
          href={`/${locale}/${mode === "register" ? "login" : "register"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="text-link underline-offset-4 hover:underline"
        >
          {mode === "register" ? t.login : t.register}
        </Link>
      </p>
    </form>
  );
}
