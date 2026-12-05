import { getContactChannels } from "@/lib/content";
import { getDictionary, type Locale } from "@/lib/i18n";
import { SectionHeading } from "../ui/section-heading";
import { Skeleton } from "../ui/skeleton";
import { container } from "../ui/styles";
import { ThemedIcon, icons } from "../ui/themed-icon";
import { ContactForm } from "./contact-form";

export function ContactSection({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const t = getDictionary(locale).contact;
  return (
    <section id="contact" className="bg-section-alt">
      <div className={`${container} pb-12 pt-12 lg:pb-[26px] lg:pt-[46px]`}>
        <SectionHeading eyebrow={t.eyebrow} title={t.title} bold lead={t.lead} leadClassName="max-w-[720px] text-[18px] leading-[1.2] sm:text-b3" />
        <div className="mt-10 grid grid-cols-1 gap-10 lg:mt-[56px] lg:grid-cols-[minmax(0,556px)_minmax(0,708px)] lg:justify-between lg:gap-14">
          <div>{children}</div>
          <div>
            <ContactForm locale={locale} />
            <p className="mt-4 text-caption text-body lg:px-8">{t.consent}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export async function ContactChannels({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).contact;
  const channels = await getContactChannels();
  const label: Record<string, string> = { phone: t.phone, email: t.email, instagram: t.instagram, facebook: t.facebook };
  const wide = channels.filter((c) => c.kind === "phone" || c.kind === "email");
  const small = channels.filter((c) => c.kind !== "phone" && c.kind !== "email");
  const external = (href: string) => href.startsWith("http");

  return (
    <>
      <ul className="space-y-[18px]">
        {wide.map((c) => (
          <li key={c.id}>
            <a href={c.href} className="flex min-h-[94px] items-center gap-4 rounded-[12px] bg-card px-4 py-3 sm:gap-6 sm:px-[22px] transition hover:brightness-[0.98]">
              <ThemedIcon {...(c.kind === "phone" ? icons.phone : icons.letter)} size={28} />
              <span className="min-w-0">
                <span className="block text-caption text-eyebrow">{label[c.kind]}</span>
                <span dir="ltr" className="mt-[13px] flex flex-wrap gap-x-2 text-[18px] leading-[1.2] text-heading [overflow-wrap:anywhere] sm:whitespace-pre-wrap sm:text-b3">
                  {c.kind === "phone" ? c.value.split(/\s*\/\s*/).map((n, i) => <span key={n}>{i > 0 ? "/ " : ""}{n}</span>) : c.value}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <ul className="mt-[18px] grid grid-cols-2 gap-4">
        {small.map((c) => (
          <li key={c.id}>
            <a
              href={c.href}
              {...(external(c.href) ? { target: "_blank", rel: "noreferrer" } : {})}
              className="block h-[94px] rounded-[12px] bg-card px-[22px] pt-[22px] transition hover:brightness-[0.98]"
            >
              <span className="block text-caption text-eyebrow">{label[c.kind]}</span>
              <span dir="ltr" className="mt-[11px] block truncate text-[18px] leading-[1.2] text-heading sm:text-b3">
                {c.value}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-b4 text-eyebrow">•&nbsp;&nbsp;{t.response}</p>
    </>
  );
}

export function ChannelsSkeleton() {
  return (
    <div className="space-y-[18px]">
      <Skeleton className="h-[94px]" />
      <Skeleton className="h-[94px]" />
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-[94px]" />
        <Skeleton className="h-[94px]" />
      </div>
    </div>
  );
}
