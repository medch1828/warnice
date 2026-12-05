/* eslint-disable @next/next/no-img-element -- logo SVG exported from Figma */

/** WarnIce brand: ice cube mark + wordmark (Poppins Bold 26.947 px). */
export function Logo({ footer = false }: { footer?: boolean }) {
  return (
    <span className="flex items-center gap-[4.2px]">
      <img
        src={footer ? "/figma/logo-footer.svg" : "/figma/logo.svg"}
        width={56.555}
        height={65.1}
        alt=""
        className="h-[52px] w-auto shrink-0 md:h-[65.1px]"
      />
      <span className="text-[22px] font-bold leading-normal capitalize text-blue-50 md:text-[26.947px]">warnIce</span>
    </span>
  );
}
