/* eslint-disable @next/next/no-img-element -- Figma-exported SVG icons */
import { getDictionary, type Locale } from "@/lib/i18n";
import { Logo } from "./logo";

const socials = [
  { name: "Facebook", src: "/figma/social/facebook.svg", w: 9.923, h: 19.891, href: "https://facebook.com/warnice" },
  { name: "TikTok", src: "/figma/social/tiktok.svg", w: 23, h: 23.054, href: "https://tiktok.com/@warnice" },
  { name: "Instagram", src: "/figma/social/instagram.svg", w: 22, h: 22.051, href: "https://instagram.com/warnice" },
  { name: "LinkedIn", src: "/figma/social/linkedin.svg", w: 23, h: 23.054, href: "https://linkedin.com/company/warnice" },
  { name: "GitHub", src: "/figma/social/github.svg", w: 23, h: 23.054, href: "https://github.com/warnice" },
];

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).footer;
  const anchors = ["#terrain", "#tarifs", "#guide", "#contact", "#equipements"];
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center px-5 pb-[58px] pt-12 text-center">
        <Logo href={`/${locale}`} />
        <p dir="ltr" className="mt-[45px] font-cal text-[14.5px] leading-[1.55] text-blue-100">
          {t.tagline}
        </p>
        <nav className="mt-[60px] flex flex-wrap justify-center gap-x-[56px] gap-y-3 text-b4 leading-[1.5]">
          {t.links.map((label, i) => (
            <a key={label} href={`/${locale}${anchors[i]}`} className="whitespace-nowrap transition-opacity hover:opacity-75">
              {label}
            </a>
          ))}
        </nav>
        <ul className="mt-[62px] flex items-center gap-[39px]">
          {socials.map((s) => (
            <li key={s.name}>
              <a href={s.href} target="_blank" rel="noreferrer" aria-label={s.name} className="grid h-[23px] place-items-center transition-opacity hover:opacity-75">
                <span className="relative block" style={{ width: s.w, height: s.h }}>
                  <img alt="" src={s.src} className="absolute inset-0 block size-full max-w-none" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
