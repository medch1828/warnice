"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, type Locale } from "@/lib/i18n";

/** "Langues · FR AR EN" pill from the design. */
export function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname();
  const rest = pathname.split("/").slice(2).join("/");
  const order: Locale[] = ["fr", "ar", "en"];
  return (
    <nav
      aria-label={label}
      className="flex h-10 w-[105px] items-center justify-center gap-[18px] rounded-[8px] bg-blue-800 text-b4"
    >
      {order.filter((l) => locales.includes(l)).map((l) => (
        <Link
          key={l}
          href={`/${l}${rest ? `/${rest}` : ""}`}
          hrefLang={l}
          aria-current={l === locale ? "true" : undefined}
          className={l === locale ? "text-blue-50" : "text-blue-100 opacity-80 transition-opacity hover:opacity-100"}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </nav>
  );
}
