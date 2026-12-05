import Link from "next/link";
import { getDictionary, type Locale } from "@/lib/i18n";
import { Logo } from "./logo";

export function AuthShell({ locale, title, lead, children }: { locale: Locale; title: string; lead: string; children: React.ReactNode }) {
  const t = getDictionary(locale).auth;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-navy">
        <div className="mx-auto flex h-[88px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-[53px]">
          <Logo href={`/${locale}`} />
          <Link href={`/${locale}`} className="text-b4 text-blue-100 hover:text-blue-50">
            {t.back}
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 py-16">
        <div className="w-full max-w-[480px] rounded-[18px] border border-line bg-card px-6 py-8 sm:px-[31px]">
          <h1 className="text-b2 text-heading">{title}</h1>
          <p className="mb-8 mt-3 text-b4 text-body">{lead}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
