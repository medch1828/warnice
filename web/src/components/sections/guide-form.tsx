"use client";

import { useState } from "react";
import { toast } from "sonner";
import { getDictionary, type Locale } from "@/lib/i18n";
import { guideSchema } from "@/lib/validation";
import { Arrow } from "../ui/arrow";
import { btn, field } from "../ui/styles";
import { ThemedIcon, icons } from "../ui/themed-icon";

export function GuideForm({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.guide;
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = guideSchema.safeParse({ email, locale });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? dict.errors.required);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await res.json().catch(() => null)) as { alreadySubscribed?: boolean; error?: string } | null;
      if (!res.ok) throw new Error(body?.error ?? dict.errors.generic);
      toast.success(body?.alreadySubscribed ? t.already : t.success);
      setEmail("");
    } catch (err) {
      toast.error(err instanceof TypeError ? dict.errors.network : (err as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-[556px]">
      <h3 className="flex items-center gap-[18px] text-b3 text-heading">
        <ThemedIcon {...icons.letter} size={28} />
        {t.formTitle}
      </h3>
      <label htmlFor="guide-email" className={`${field.label} mt-[54px]`}>
        {t.emailLabel}
      </label>
      <input
        id="guide-email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder={t.emailPlaceholder}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "guide-email-error" : undefined}
        className={field.input}
      />
      {error && (
        <span id="guide-email-error" className={field.error}>
          {error}
        </span>
      )}
      <button type="submit" disabled={pending} className={`${btn.base} ${btn.primary} mt-[26px] w-full`}>
        {t.submit}
        <Arrow />
      </button>
      <p className="mt-[22px] text-caption text-eyebrow">{t.noSpam}</p>
    </form>
  );
}
