import Link from "next/link";
import { getDictionary, type Locale } from "@/lib/i18n";
import { ThemeToggle } from "../header/theme-toggle";
import { Logo } from "../logo";
import { LogoutButton } from "./logout-button";

export function AuthShellHeader({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  return (
    <header className="bg-navy">
      <div className="mx-auto flex h-[88px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-[53px]">
        <Logo href={`/${locale}`} />
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href={`/${locale}`} className="hidden text-b4 text-blue-100 hover:text-blue-50 sm:inline">
            {t.auth.back}
          </Link>
          <ThemeToggle label={t.nav.theme} />
          <LogoutButton locale={locale} />
        </div>
      </div>
    </header>
  );
}
