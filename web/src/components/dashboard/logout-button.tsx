"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { getDictionary, type Locale } from "@/lib/i18n";

export function LogoutButton({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const res = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
        if (!res?.ok) {
          toast.error(dict.errors.generic);
          setPending(false);
          return;
        }
        router.replace(`/${locale}`);
        router.refresh();
      }}
      className="inline-flex items-center gap-2 rounded-[2.4px] bg-blue-50 px-4 py-2.5 text-b4 font-medium text-[#141414] hover:bg-white disabled:opacity-60"
    >
      <LogOut className="size-4 rtl:-scale-x-100" aria-hidden />
      {dict.auth.logout}
    </button>
  );
}
