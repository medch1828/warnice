import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cal_Sans, Poppins } from "next/font/google";
import { Providers } from "@/components/providers";
import { dirOf, getDictionary, isLocale, locales } from "@/lib/i18n";
import "../globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-poppins",
});

const calSans = Cal_Sans({ subsets: ["latin"], weight: "400", variable: "--font-cal-sans" });

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    title: t.meta.title,
    description: t.meta.description,
    icons: { icon: "/figma/brand/ice-cube-mark.svg" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} dir={dirOf(lang)} suppressHydrationWarning className={`${poppins.variable} ${calSans.variable}`}>
      <body className="min-h-screen bg-section-alt font-sans text-heading antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
