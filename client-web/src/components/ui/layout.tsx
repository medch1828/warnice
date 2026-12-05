import type { ReactNode } from "react";

/** Full-width section band with the 1440 px design frame and its 60 px gutters inside. */
export function Section({
  id,
  className = "",
  innerClassName = "",
  children,
  label,
}: {
  id?: string;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
  label?: string;
}) {
  return (
    <section id={id} aria-label={label} className={className}>
      <div className={`mx-auto w-full max-w-[1440px] px-5 md:px-10 xl:px-[60px] ${innerClassName}`}>{children}</div>
    </section>
  );
}

/** Section title (B1, 44 px) and its B4 lead line. */
export function SectionIntro({
  title,
  lead,
  dark = false,
  className = "",
}: {
  title: string;
  lead?: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-[14px] ${className}`}>
      <h2 className={`text-[32px] leading-[1.2] md:text-[38px] xl:text-b1 ${dark ? "text-blue-50" : "text-navy"}`}>{title}</h2>
      {lead && <p className={`text-b4 ${dark ? "text-blue-100" : "text-body"}`}>{lead}</p>}
    </div>
  );
}

/** Icon + B3 title + B4 text row used in several sections. */
export function Feature({
  icon,
  title,
  text,
  iconSize = 28,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  iconSize?: number;
}) {
  return (
    <div className="flex items-start gap-[18px]">
      <div style={{ width: iconSize }} className="shrink-0">
        {icon}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-[10px]">
        <h3 className="text-b3 text-navy">{title}</h3>
        <p className="text-b4 text-body">{text}</p>
      </div>
    </div>
  );
}
