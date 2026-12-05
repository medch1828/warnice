import { getDictionary, type Locale } from "@/lib/i18n";
import { Arrow } from "../ui/arrow";
import { CheckList } from "../ui/check-list";
import { IntentLink } from "../ui/intent-link";
import { btn } from "../ui/styles";
import { LiveDashboard } from "./live-dashboard";

export function Hero({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).hero;
  return (
    <section id="accueil" className="bg-section-alt">
      <div className="mx-auto grid grid-cols-1 max-w-[1440px] gap-12 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-[minmax(0,690px)_minmax(0,570px)] lg:justify-between lg:gap-10 lg:px-[60px] lg:pb-[135px] lg:pt-[80px]">
        <div>
          <p className="text-b4 text-eyebrow">{t.eyebrow}</p>
          <h1 className="mt-[29px] text-[40px] font-bold leading-[1.2] text-heading sm:text-[52px] lg:text-t3">{t.title}</h1>
          <p className="mt-[39px] max-w-[630px] text-[18px] leading-[1.2] text-body sm:text-b3">{t.lead}</p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row lg:mt-[58px]">
            <IntentLink intent={{ kind: "INSTALL" }} className={`${btn.base} ${btn.primary} sm:w-[326px]`}>
              {t.primary}
              <Arrow />
            </IntentLink>
            <a href="#equipements" className={`${btn.base} ${btn.soft} sm:w-[290px]`}>
              {t.secondary}
            </a>
          </div>
          <CheckList items={t.checks} className="mt-5 space-y-[8px] text-body" />
        </div>

        <div className="w-full max-w-[570px] justify-self-center lg:justify-self-end">
          <div className="mb-[21px] flex justify-between ps-[10px] text-b4 lg:pe-[75px]">
            <span className="text-eyebrow">{t.liveLabel}</span>
            <span className="text-body">{t.demoLabel}</span>
          </div>
          <LiveDashboard locale={locale} roomSlug="chambre-froide-02" />
        </div>
      </div>
    </section>
  );
}
