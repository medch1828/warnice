import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { getDictionary, isLocale } from "@/lib/i18n";

export default async function LoginPage({ params }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang).auth;
  return (
    <AuthShell locale={lang} title={t.loginTitle} lead={t.loginLead}>
      <Suspense>
        <AuthForm locale={lang} mode="login" />
      </Suspense>
    </AuthShell>
  );
}
