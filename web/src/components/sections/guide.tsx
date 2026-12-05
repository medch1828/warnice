import { getDictionary, type Locale } from "@/lib/i18n";
import { CheckList } from "../ui/check-list";
import { container } from "../ui/styles";
import { ThemedIcon, icons } from "../ui/themed-icon";
import { GuideForm } from "./guide-form";

export function GuideSection({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).guide;
  return (
    <section id="guide" className="bg-section-alt">
      <div className={`${container} py-12 lg:py-[54px]`}>
        <div className="grid grid-cols-1 overflow-hidden rounded-[18px] lg:min-h-[522px] lg:grid-cols-[657fr_663fr]">
          <div className="bg-panel px-6 py-10 sm:px-[42px] lg:pb-[30px] lg:pt-[42px]">
            <p className="text-b4 text-blue-100">{t.eyebrow}</p>
            <h2 className="mt-[27px] max-w-[550px] text-[32px] leading-[1.2] text-blue-50 sm:text-[38px] lg:text-b1">{t.title}</h2>
            <p className="mt-[27px] max-w-[545px] text-b4 text-blue-100">{t.lead}</p>
            <CheckList items={t.points} className="mt-[38px] space-y-[15px] text-blue-50" />
            <p className="mt-[31px] flex items-center gap-[13px] text-caption text-blue-100">
              <ThemedIcon {...icons.documentOnPanel} size={20} />
              {t.file}
            </p>
          </div>
          <div className="bg-card px-6 py-10 sm:px-[42px] lg:pt-[112px]">
            <GuideForm locale={locale} />
          </div>
        </div>
      </div>
    </section>
  );
}
