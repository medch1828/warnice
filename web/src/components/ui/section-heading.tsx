type Props = {
  eyebrow: string;
  title: string;
  lead?: string;
  bold?: boolean;
  aside?: React.ReactNode;
  leadClassName?: string;
};

/** Eyebrow + B1 title + lead, with an optional link aligned right on desktop. */
export function SectionHeading({ eyebrow, title, lead, bold, aside, leadClassName = "max-w-[940px] text-b4" }: Props) {
  return (
    <div>
      <p className="text-b4 text-eyebrow">{eyebrow}</p>
      <h2
        className={
          bold
            ? "mt-3 text-[38px] font-bold leading-[1.2] text-heading sm:text-[48px] lg:text-t3"
            : "mt-5 text-[32px] leading-[1.2] text-heading sm:text-[38px] lg:text-b1"
        }
      >
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        {lead && <p className={`text-body ${leadClassName}`}>{lead}</p>}
        {aside}
      </div>
    </div>
  );
}
