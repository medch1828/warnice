import Link from "next/link";
import { getDictionary, type Locale } from "@/lib/i18n";
import { Logo } from "../logo";
import { AccountButton } from "./account-button";
import { LangSwitch } from "./lang-switch";
import { MobileMenu } from "./mobile-menu";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).nav;
  const home = `/${locale}`;
  const links = [
    { href: `${home}#accueil`, label: t.home },
    { href: `${home}#terrain`, label: t.about },
    { href: `${home}#tarifs`, label: t.timeline },
    { href: `${home}#contact`, label: t.faqs },
  ];

  return (
    <header className="relative z-30 bg-navy">
      <div className="mx-auto flex h-[88px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:h-[125px] lg:ps-[53px] lg:pe-[66px]">
        <div className="flex items-center lg:gap-[64px] xl:gap-[217px]">
          <Logo href={home} />
          <div className="hidden items-center gap-2 lg:flex">
            <LangSwitch locale={locale} label={t.languages} />
            <ThemeToggle label={t.theme} />
          </div>
        </div>

        <div className="hidden items-center gap-[42px] lg:flex">
          <nav className="flex items-center gap-10 text-b4 leading-[1.5] text-[#f4f3f0] xl:gap-[60px]">
            {links.map((l) => (
              <Link key={l.label} href={l.href} className="transition-opacity hover:opacity-75">
                {l.label}
              </Link>
            ))}
          </nav>
          <AccountButton locale={locale} />
        </div>

        <MobileMenu openLabel={t.menu} closeLabel={t.close}>
          <nav className="flex flex-col text-b3 text-[#f4f3f0]">
            {links.map((l) => (
              <Link key={l.label} href={l.href} className="border-b border-blue-900 py-3">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <LangSwitch locale={locale} label={t.languages} />
              <ThemeToggle label={t.theme} />
            </div>
            <AccountButton locale={locale} className="px-6" />
          </div>
        </MobileMenu>
      </div>
    </header>
  );
}
