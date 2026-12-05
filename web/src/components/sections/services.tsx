import { getPlans, getServiceSteps } from "@/lib/content";
import { getDictionary, intlLocale, type Locale } from "@/lib/i18n";
import { Arrow } from "../ui/arrow";
import { CheckList } from "../ui/check-list";
import { IntentLink } from "../ui/intent-link";
import { SectionHeading } from "../ui/section-heading";
import { Skeleton } from "../ui/skeleton";
import { btn, container } from "../ui/styles";

export function ServicesSection({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const t = getDictionary(locale).services;
  return (
    <section id="tarifs" className="bg-section">
      <div className={`${container} pb-14 pt-12 lg:pb-[45px] lg:pt-[45px]`}>
        <SectionHeading eyebrow={t.eyebrow} title={t.title} lead={t.lead} leadClassName="text-b4" />
        <div className="mt-8 lg:mt-[40px]">{children}</div>
      </div>
    </section>
  );
}

export async function ServicesContent({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).services;
  const [steps, plans] = await Promise.all([getServiceSteps(locale), getPlans(locale)]);
  const price = (n: number) => new Intl.NumberFormat(intlLocale(locale)).format(n);

  return (
    <>
      <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.id} className="flex min-h-[112px] gap-[18px] rounded-[12px] bg-tile px-5 pb-4 pt-[22px]">
            <span className="w-[42px] shrink-0 pt-[3px] text-b3 text-eyebrow">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h3 className="text-b3 text-heading">{step.title}</h3>
              <p className="mt-[11px] max-w-[320px] text-b4 text-body">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {plans.map((plan) => {
          const onPanel = plan.featured;
          return (
            <article
              key={plan.slug}
              className={`flex flex-col rounded-[18px] px-5 pb-[17px] pt-7 sm:px-7 ${onPanel ? "bg-panel" : "bg-tile"}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 sm:pe-[23px]">
                <h3 className={`text-b3 ${onPanel ? "text-blue-50" : "text-heading"}`}>{plan.name}</h3>
                <span className={`w-[260px] text-caption ${onPanel ? "text-blue-100" : "text-eyebrow"}`}>{plan.badge}</span>
              </div>
              <p className={`mt-[41px] text-b2 ${onPanel ? "text-blue-50" : "text-heading"}`}>
                {t.from} {price(plan.priceDa)} {t.currency}
              </p>
              <p className={`mt-[10px] text-caption ${onPanel ? "text-blue-100" : "text-body"}`}>{plan.period}</p>
              <p className={`mt-[31px] max-w-[580px] text-b4 ${onPanel ? "text-blue-100" : "text-body"}`}>{plan.description}</p>
              <CheckList
                items={plan.features}
                className="mt-[33px] space-y-3"
                itemClassName={onPanel ? "text-blue-50" : "text-body"}
              />
              <IntentLink
                intent={{ kind: "QUOTE", planSlug: plan.slug === "care" ? "care" : "purchase" }}
                className={`${btn.base} ${onPanel ? btn.onPanel : btn.primary} mt-6 w-full lg:mt-[12px]`}
              >
                {plan.cta}
                <Arrow />
              </IntentLink>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function ServicesSkeleton() {
  return (
    <>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[112px]" />
        ))}
      </div>
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-[455px] rounded-[18px]" />
        ))}
      </div>
    </>
  );
}
