"use client";

import { useState } from "react";
import { toast } from "sonner";
import { getDictionary, type Locale } from "@/lib/i18n";
import { quoteStatuses } from "@/lib/validation";

export function QuoteStatusSelect({ id, status, locale }: { id: string; status: string; locale: Locale }) {
  const dict = getDictionary(locale);
  const [value, setValue] = useState(status);
  const [pending, setPending] = useState(false);

  async function update(next: string) {
    const previous = value;
    setValue(next);
    setPending(true);
    try {
      const res = await fetch(`/api/quotes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error();
      toast.success(dict.dashboard.updated);
    } catch {
      setValue(previous);
      toast.error(dict.errors.generic);
    } finally {
      setPending(false);
    }
  }

  return (
    <select
      value={value}
      disabled={pending}
      onChange={(e) => update(e.target.value)}
      aria-label="Status"
      className="rounded-[8px] border border-line bg-card px-2 py-1.5 text-b4 text-heading"
    >
      {quoteStatuses.map((s) => (
        <option key={s} value={s}>
          {dict.dashboard.status[s]}
        </option>
      ))}
    </select>
  );
}
