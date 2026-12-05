/* eslint-disable @next/next/no-img-element -- cropped photo uses Figma's percentage-based image fill */
import { getGallery } from "@/lib/content";
import { getDictionary, type Locale } from "@/lib/i18n";
import { Arrow } from "../ui/arrow";
import { IntentLink } from "../ui/intent-link";
import { SectionHeading } from "../ui/section-heading";
import { Skeleton } from "../ui/skeleton";
import { container } from "../ui/styles";

export function TerrainSection({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const t = getDictionary(locale).terrain;
  return (
    <section id="terrain" className="bg-section">
      <div className={`${container} pb-14 pt-12 lg:pb-[54px] lg:pt-[52px]`}>
        <SectionHeading
          eyebrow={t.eyebrow}
          title={t.title}
          lead={t.lead}
          leadClassName="max-w-[920px] text-b4"
          aside={
            <IntentLink intent={{ kind: "VISIT" }} className="shrink-0 text-b4 text-link hover:underline lg:w-[260px]">
              {t.link}
              <Arrow />
            </IntentLink>
          }
        />
        <div className="mt-8 lg:mt-[39px]">{children}</div>
      </div>
    </section>
  );
}

export async function Gallery({ locale }: { locale: Locale }) {
  const items = await getGallery(locale);
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <article key={item.id} className="h-[370px] overflow-hidden rounded-[16px] bg-tile">
          <div className="relative h-[276px] overflow-hidden">
            <img
              alt={item.title}
              src={item.imageUrl}
              loading="lazy"
              className="absolute max-w-none"
              style={{ width: `${item.cropW}%`, height: `${item.cropH}%`, left: `${item.cropX}%`, top: `${item.cropY}%` }}
            />
          </div>
          <div className="px-[22px] pt-[22px]">
            <p className="text-caption text-eyebrow">{item.category}</p>
            <h3 className="mt-[15px] text-b4 text-heading">{item.title}</h3>
          </div>
        </article>
      ))}
    </div>
  );
}

export function GallerySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-[370px] rounded-[16px]" />
      ))}
    </div>
  );
}
