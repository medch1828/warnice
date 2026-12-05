"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getDictionary, type Locale } from "@/lib/i18n";

/** "Registre" button; becomes a dashboard link once signed in. */
export function AccountButton({ locale, className = "" }: { locale: Locale; className?: string }) {
  const t = getDictionary(locale).nav;
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user: unknown } | null) => active && setSignedIn(Boolean(data?.user)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <Link
      href={signedIn ? `/${locale}/dashboard` : `/${locale}/register`}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-[2.4px] bg-blue-50 px-8 py-[15.6px] text-[16.8px] font-medium leading-[1.5] text-[#141414] transition hover:bg-white ${className}`}
    >
      {signedIn ? t.dashboard : t.register}
    </Link>
  );
}
