import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/header/site-header";
import { ChannelsSkeleton, ContactChannels, ContactSection } from "@/components/sections/contact";
import { EquipmentGrid, EquipmentSection, EquipmentSkeleton } from "@/components/sections/equipment";
import { GuideSection } from "@/components/sections/guide";
import { Hero } from "@/components/sections/hero";
import { ServicesContent, ServicesSection, ServicesSkeleton } from "@/components/sections/services";
import { Gallery, GallerySkeleton, TerrainSection } from "@/components/sections/terrain";
import { SiteFooter } from "@/components/site-footer";
import { isLocale } from "@/lib/i18n";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <>
      <SiteHeader locale={lang} />
      <main>
        <Hero locale={lang} />
        <TerrainSection locale={lang}>
          <Suspense fallback={<GallerySkeleton />}>
            <Gallery locale={lang} />
          </Suspense>
        </TerrainSection>
        <EquipmentSection locale={lang}>
          <Suspense fallback={<EquipmentSkeleton />}>
            <EquipmentGrid locale={lang} />
          </Suspense>
        </EquipmentSection>
        <ServicesSection locale={lang}>
          <Suspense fallback={<ServicesSkeleton />}>
            <ServicesContent locale={lang} />
          </Suspense>
        </ServicesSection>
        <GuideSection locale={lang} />
        <ContactSection locale={lang}>
          <Suspense fallback={<ChannelsSkeleton />}>
            <ContactChannels locale={lang} />
          </Suspense>
        </ContactSection>
      </main>
      <SiteFooter locale={lang} />
    </>
  );
}
