/* eslint-disable @next/next/no-img-element -- local SVG icons exported from Figma, used at their native size */

/** Icon exported from the Figma file (Solar "Linear" set), shown at its native size. */
export function Icon({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  return (
    <img
      src={`/figma/${name}.svg`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className={`block shrink-0 ${className ?? ""}`}
    />
  );
}
