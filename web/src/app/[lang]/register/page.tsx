import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getDictionary, isLocale } from "@/lib/i18n";

export default async function RegisterPage({ params }: PageProps<"/[lang]/register">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang).auth;
  return (
    <AuthShell locale={lang} title={t.registerTitle} lead={t.registerLead}>
      <Suspense>
        <AuthForm locale={lang} mode="register" />
      </Suspense>
    </AuthShell>
  );
}
