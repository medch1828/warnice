"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getDictionary, type Locale } from "@/lib/i18n";
import { quoteSchema } from "@/lib/validation";
import { Arrow } from "../ui/arrow";
import { INTENT_EVENT, type QuoteIntent } from "../ui/intent-link";
import { btn, field } from "../ui/styles";

type Fields = { name: string; location: string; space: string; contact: string };
type FieldErrors = Partial<Record<keyof Fields, string>>;
const empty: Fields = { name: "", location: "", space: "", contact: "" };

export function ContactForm({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.contact;
  const [values, setValues] = useState<Fields>(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [intent, setIntent] = useState<QuoteIntent | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const onIntent = (e: Event) => setIntent((e as CustomEvent<QuoteIntent>).detail);
    window.addEventListener(INTENT_EVENT, onIntent);
    return () => window.removeEventListener(INTENT_EVENT, onIntent);
  }, []);

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...values, kind: intent?.kind ?? "QUOTE", planSlug: intent?.planSlug, locale };
    const parsed = quoteSchema.safeParse(payload);
    if (!parsed.success) {
      const fe: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Fields;
        if (key in empty && !fe[key]) fe[key] = issue.message;
      }
      setErrors(fe);
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await res.json().catch(() => null)) as { error?: string; fields?: Record<string, string[]> } | null;
      if (!res.ok) {
        if (body?.fields) {
          setErrors(Object.fromEntries(Object.entries(body.fields).map(([k, v]) => [k, v[0]])) as FieldErrors);
        }
        throw new Error(body?.error ?? dict.errors.generic);
      }
      toast.success(t.success);
      setValues(empty);
      setIntent(null);
    } catch (err) {
      toast.error(err instanceof TypeError ? dict.errors.network : (err as Error).message);
    } finally {
      setPending(false);
    }
  }

  const input = (key: keyof Fields, label: string, placeholder: string, autoComplete?: string) => (
    <div>
      <label htmlFor={`quote-${key}`} className={field.label}>
        {label}
      </label>
      <input
        id={`quote-${key}`}
        name={key}
        value={values[key]}
        onChange={set(key)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={errors[key] ? `quote-${key}-error` : undefined}
        className={field.input}
      />
      {errors[key] && (
        <span id={`quote-${key}-error`} className={field.error}>
          {errors[key]}
        </span>
      )}
    </div>
  );

  const intentLabel = intent ? `${t.kinds[intent.kind]}${intent.planSlug ? ` · ${t.plans[intent.planSlug]}` : ""}` : null;

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-[18px] border border-line bg-card px-5 pb-6 pt-[29px] sm:px-[31px]">
      <h3 className="text-b2 text-heading">{t.formTitle}</h3>
      <p className="mt-[15px] text-b4 text-body">{t.formLead}</p>
      {intentLabel && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-tile py-1 pe-1.5 ps-3 text-caption text-eyebrow">
          {t.selected} {intentLabel}
          <button type="button" onClick={() => setIntent(null)} aria-label={t.clear} className="grid size-5 place-items-center rounded-full hover:bg-line">
            <X className="size-3" aria-hidden />
          </button>
        </p>
      )}
      <div className="mt-[34px] grid grid-cols-1 gap-x-6 gap-y-[26px] sm:grid-cols-2">
        {input("name", t.name, t.namePh, "name")}
        {input("location", t.location, t.locationPh, "address-level2")}
        <div className="sm:col-span-2">{input("space", t.space, t.spacePh)}</div>
        <div className="sm:col-span-2">{input("contact", t.contactField, t.contactPh, "tel")}</div>
      </div>
      <button type="submit" disabled={pending} className={`${btn.base} ${btn.primary} mt-[18px] w-full`}>
        {t.submit}
        <Arrow />
      </button>
    </form>
  );
}
