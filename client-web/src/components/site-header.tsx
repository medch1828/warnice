"use client";

import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { btnLight, link } from "@/components/ui/styles";

const NAV = [
  { href: "#platform", label: "Platform" },
  { href: "#rooms", label: "Cold rooms" },
  { href: "#stock", label: "Stock & AI" },
  { href: "#how-it-works", label: "How it works" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 bg-navy">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 py-3 md:px-10 md:py-4 xl:px-[60px]">
        <a href="#top" className={`${link} shrink-0`} aria-label="WarnIce home">
          <Logo />
        </a>

        <nav aria-label="Main" className="hidden items-center gap-[30px] lg:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className={`${link} text-b4 text-blue-50 hover:text-blue-400`}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-6">
          <span className="hidden text-b4 text-blue-100 sm:inline" title="English">
            EN
          </span>
          <span className="hidden sm:block">
            <a href="#demo" className={`${btnLight} px-6 py-[14px]`}>
              Book a demo
            </a>
          </span>
          <button
            type="button"
            className={`${link} flex size-11 items-center justify-center rounded-[6px] text-blue-50 lg:hidden`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="animate-fade-in border-t border-blue-900 bg-navy px-5 pb-6 pt-2 lg:hidden">
          <ul className="flex flex-col">
            {NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={() => setOpen(false)} className={`${link} block py-3 text-b4 text-blue-50`}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <a href="#demo" onClick={() => setOpen(false)} className={`${btnLight} mt-3 w-full px-6 py-[14px]`}>
            Book a demo
          </a>
        </nav>
      )}
    </header>
  );
}
