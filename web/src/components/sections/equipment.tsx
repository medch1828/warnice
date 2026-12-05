import { getEquipment } from "@/lib/content";
import { getDictionary, type Locale } from "@/lib/i18n";
import { Arrow } from "../ui/arrow";
import { IntentLink } from "../ui/intent-link";
import { SectionHeading } from "../ui/section-heading";
import { Skeleton } from "../ui/skeleton";
import { btn, container } from "../ui/styles";
import { ThemedIcon, icons } from "../ui/themed-icon";

const iconFor = { camera: icons.camera, wind: icons.wind, waterdrop: icons.waterdrop, thermometer: icons.thermometer } as const;

export function EquipmentSection({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const t = getDictionary(locale).equipment;
  return (
    <section id="equipements" className="bg-section-alt">
      <div className={`${container} pb-14 pt-12 lg:pb-[34px] lg:pt-[52px]`}>
        <SectionHeading
          eyebrow={t.eyebrow}
          title={t.title}
          lead={t.lead}
          aside={
            <IntentLink intent={{ kind: "AUDIT" }} className="shrink-0 text-b4 text-link hover:underline lg:w-[300px]">
              {t.link}
              <Arrow />
            </IntentLink>
          }
        />
        <div className="mt-8 lg:mt-[41px]">{children}</div>
        <div className="mt-6 flex flex-col gap-4 rounded-[12px] bg-panel p-4 sm:flex-row sm:items-center sm:justify-between lg:mt-[42px] lg:h-[72px] lg:py-2 lg:pe-4 lg:ps-6">
          <p className="text-b4 text-blue-50">{t.included}</p>
          <IntentLink intent={{ kind: "AUDIT" }} className={`${btn.base} ${btn.onPanel} shrink-0 px-4 sm:w-[316px]`}>
            {t.link}
            <Arrow />
          </IntentLink>
        </div>
      </div>
    </section>
  );
}

export async function EquipmentGrid({ locale }: { locale: Locale }) {
  const items = await getEquipment(locale);
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-[22px] lg:grid-cols-2">
      {items.map((item) => {
        const icon = iconFor[item.icon as keyof typeof iconFor] ?? icons.camera;
        return (
          <article key={item.id} className="flex min-h-[170px] gap-[23px] rounded-[16px] border border-line bg-card p-[19px] pt-[21px]">
            <div className="grid h-[122px] w-[88px] shrink-0 place-items-center rounded-[12px] bg-tile sm:w-[116px]">
              <ThemedIcon light={icon.light} dark={icon.dark} size={52} />
            </div>
            <div className="min-w-0 max-w-[460px]">
              <p className="text-caption text-eyebrow">{item.tag}</p>
              <h3 className="mt-[13px] text-b3 text-heading">{item.name}</h3>
              <p className="mt-[15px] text-b4 text-body">{item.description}</p>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function EquipmentSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-[22px] lg:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[170px] rounded-[16px]" />
      ))}
    </div>
  );
}
