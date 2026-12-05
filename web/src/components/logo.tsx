/* eslint-disable @next/next/no-img-element -- Figma-exported SVG mark */
import Link from "next/link";

export function Logo({ href, className = "" }: { href: string; className?: string }) {
  return (
    <Link href={href} className={`flex shrink-0 items-center gap-[6px] ${className}`} aria-label="WarnIce">
      <span className="relative h-[62px] w-[54px] shrink-0 lg:h-[93px] lg:w-[80.793px]">
        <img alt="" src="/figma/brand/ice-cube-mark.svg" className="absolute inset-0 block size-full max-w-none" />
      </span>
      <span dir="ltr" className="whitespace-nowrap text-[28px] font-bold leading-normal text-blue-50 lg:text-[38.496px]">
        WarnIce
      </span>
    </Link>
  );
}
