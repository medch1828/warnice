"use client";

import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { Icon } from "@/components/ui/icon";
import { Section } from "@/components/ui/layout";
import { btnPrimary, field, focus } from "@/components/ui/styles";
import { ApiError, apiPost } from "@/lib/client";
import { PRODUCT_TYPES, ROOMS_RANGES } from "@/lib/domain";
import { demoRequestSchema } from "@/lib/validation";

type Errors = Record<string, string[] | undefined>;

const initial = { fullName: "", company: "", email: "", roomsRange: "", productTypes: [] as string[], website: "" };

function Label({ htmlFor, id, children }: { htmlFor?: string; id?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} id={id} className="text-b4 text-navy">
      {children}
    </label>
  );
}

function ErrorText({ id, errors }: { id: string; errors?: string[] }) {
  if (!errors?.[0]) return null;
  return (
    <p id={id} className="text-caption text-danger">
      {errors[0]}
    </p>
  );
}

/** Multi-select dropdown styled as the Figma "Product types" field. */
function ProductTypes({
  value,
  onChange,
  invalid,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const labels = PRODUCT_TYPES.filter((p) => value.includes(p.value)).map((p) => p.label);
  const summary = labels.length === 0 ? null : labels.length <= 2 ? labels.join(", ") : `${labels[0]} +${labels.length - 1} more`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        id="demo-productTypes"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby="demo-productTypes-label demo-productTypes"
        data-invalid={invalid || undefined}
        aria-describedby={invalid ? "demo-productTypes-error" : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`${field} flex items-center gap-3 text-left data-[invalid]:border-danger`}
      >
        <span className={`min-w-0 flex-1 truncate ${summary ? "text-navy" : "text-body"}`}>
          {summary ?? "Meat, fruits, vegetables"}
        </span>
        <Icon name="form-arrow-down" size={20} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul
          id={listId}
          role="group"
          aria-labelledby="demo-productTypes-label"
          className="absolute inset-x-0 z-20 mt-2 max-h-72 animate-pop-in overflow-auto rounded-[6px] border border-blue-100 bg-white py-1 shadow-card"
        >
          {PRODUCT_TYPES.map((p) => {
            const checked = value.includes(p.value);
            return (
              <li key={p.value}>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-b4 text-navy transition-colors hover:bg-blue-50">
                  <input
                    type="checkbox"
                    className="size-4 accent-[#0c1d3e]"
                    checked={checked}
                    onChange={() => onChange(checked ? value.filter((v) => v !== p.value) : [...value, p.value])}
                  />
                  {p.label}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function DemoRequest() {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof typeof initial>(key: K, value: (typeof initial)[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const inv = (key: string) => ({
    "aria-invalid": !!errors[key]?.length,
    "aria-describedby": errors[key]?.length ? `demo-${key}-error` : undefined,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = demoRequestSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid]")?.focus());
      return;
    }
    setStatus("sending");
    try {
      await apiPost("/api/demo-requests", parsed.data);
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <Section id="demo" className="bg-blue-50" innerClassName="py-16 md:py-20" label="Request a demo">
      <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:justify-between lg:gap-16">
        <div className="flex flex-col gap-6 lg:w-[40%] xl:w-[520px] xl:shrink-0">
          <h2 className="text-[32px] leading-[1.2] text-navy md:text-[38px] xl:text-b1">Better storage starts with better visibility.</h2>
          <p className="text-[18px] leading-[1.2] text-body md:text-b3">
            Tell us about your cold rooms. Discover how monitoring, stock traceability and AI analysis can work together for your
            operation.
          </p>
          <ul className="flex flex-col gap-6 text-b4 text-body">
            <li>A walkthrough tailored to your rooms</li>
            <li>Your monitoring and stock workflows</li>
            <li>A closer look at AI batch analysis</li>
          </ul>
        </div>

        <div className="min-w-0 flex-1 rounded-[8px] bg-white p-5 md:p-8">
          {status === "sent" ? (
            <div role="status" className="flex animate-fade-in flex-col items-start gap-[22px] py-6">
              <span className="flex size-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <h3 className="text-b3 text-navy">Thank you, {form.fullName.split(" ")[0]}.</h3>
              <p className="text-b4 text-body">
                Your demo request for {form.company} is in. We&rsquo;ll reply to {form.email.toLowerCase()} to schedule a walkthrough
                tailored to your rooms.
              </p>
              <button
                type="button"
                onClick={() => {
                  setForm(initial);
                  setStatus("idle");
                }}
                className={`${focus} rounded-[4px] text-b4 text-blue-700 underline-offset-4 hover:underline`}
              >
                Send another request
              </button>
            </div>
          ) : (
            <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-[22px]" aria-labelledby="demo-title">
              <h3 id="demo-title" className="text-b3 text-navy">
                Let&rsquo;s talk about your cold chain.
              </h3>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-[10px]">
                  <Label htmlFor="demo-fullName">Full name</Label>
                  <input
                    id="demo-fullName"
                    className={field}
                    placeholder="Your name"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(e) => set("fullName", e.target.value)}
                    {...inv("fullName")}
                  />
                  <ErrorText id="demo-fullName-error" errors={errors.fullName} />
                </div>
                <div className="flex min-w-0 flex-col gap-[10px]">
                  <Label htmlFor="demo-company">Company</Label>
                  <input
                    id="demo-company"
                    className={field}
                    placeholder="Company name"
                    autoComplete="organization"
                    value={form.company}
                    onChange={(e) => set("company", e.target.value)}
                    {...inv("company")}
                  />
                  <ErrorText id="demo-company-error" errors={errors.company} />
                </div>
              </div>

              <div className="flex flex-col gap-[10px]">
                <Label htmlFor="demo-email">Work email</Label>
                <div className="relative">
                  <input
                    id="demo-email"
                    type="email"
                    inputMode="email"
                    className={`${field} pr-12`}
                    placeholder="you@company.com"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    {...inv("email")}
                  />
                  <Icon name="form-letter" size={20} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
                </div>
                <ErrorText id="demo-email-error" errors={errors.email} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-[10px]">
                  <Label htmlFor="demo-roomsRange">Number of rooms</Label>
                  <select
                    id="demo-roomsRange"
                    className={`${field} appearance-none bg-[url(/figma/form-arrow-down.svg)] bg-[length:20px_20px] bg-[position:right_16px_center] bg-no-repeat pr-12 ${
                      form.roomsRange ? "" : "text-body"
                    }`}
                    value={form.roomsRange}
                    onChange={(e) => set("roomsRange", e.target.value)}
                    {...inv("roomsRange")}
                  >
                    <option value="" disabled>
                      Select range
                    </option>
                    {ROOMS_RANGES.map((r) => (
                      <option key={r.value} value={r.value} className="text-navy">
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <ErrorText id="demo-roomsRange-error" errors={errors.roomsRange} />
                </div>
                <div className="flex min-w-0 flex-col gap-[10px]">
                  <Label id="demo-productTypes-label">Product types</Label>
                  <ProductTypes
                    value={form.productTypes}
                    onChange={(v) => set("productTypes", v)}
                    invalid={!!errors.productTypes?.length}
                  />
                  <ErrorText id="demo-productTypes-error" errors={errors.productTypes} />
                </div>
              </div>

              {/* Honeypot: hidden from people and assistive technology. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
                <label>
                  Website
                  <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} />
                </label>
              </div>

              {formError && (
                <p role="alert" className="rounded-[6px] bg-danger/10 p-3 text-caption text-danger">
                  {formError}
                </p>
              )}

              <button type="submit" disabled={status === "sending"} className={`${btnPrimary} w-full justify-end px-6 py-[18px] whitespace-pre`}>
                {status === "sending" ? (
                  <>
                    <span className="size-4 animate-spin rounded-full border-2 border-blue-50/40 border-t-blue-50" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  "Request my demo  →"
                )}
              </button>
              <p className="text-caption text-body">We&rsquo;ll use these details to respond to your demo request.</p>
            </form>
          )}
        </div>
      </div>
    </Section>
  );
}
