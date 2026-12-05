import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShellHeader } from "@/components/dashboard/header";
import { QuoteStatusSelect } from "@/components/dashboard/quote-status";
import { Skeleton } from "@/components/ui/skeleton";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getDictionary, intlLocale, isLocale, type Locale } from "@/lib/i18n";

export default async function DashboardPage({ params }: PageProps<"/[lang]/dashboard">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <div className="min-h-screen">
      <AuthShellHeader locale={lang} />
      <main className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-[60px]">
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardContent locale={lang} />
        </Suspense>
      </main>
    </div>
  );
}

async function DashboardContent({ locale }: { locale: Locale }) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/${locale}/dashboard`);
  const t = getDictionary(locale);
  const d = t.dashboard;
  const date = (v: Date) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" }).format(v);
  const isAdmin = session.role === "ADMIN";

  const [quotes, subscribers, alerts] = await Promise.all([
    db.quoteRequest.findMany({
      where: isAdmin ? {} : { userId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    isAdmin ? db.guideSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 100 }) : Promise.resolve([]),
    isAdmin
      ? db.alert.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { room: { select: { name: true } } } })
      : Promise.resolve([]),
  ]);

  return (
    <>
      <p className="text-b4 text-eyebrow">{d.title}</p>
      <h1 className="mt-3 text-[32px] leading-[1.2] text-heading lg:text-b1">{d.hello(session.name)}</h1>

      {isAdmin && (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat label={d.quotes} value={quotes.length} />
          <Stat label={d.subscribers} value={subscribers.length} />
          <Stat label={d.alerts} value={alerts.filter((a) => !a.resolvedAt).length} />
        </div>
      )}

      <Card title={isAdmin ? d.quotes : d.myQuotes}>
        {quotes.length === 0 ? (
          <Empty text={d.empty} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-start text-b4">
              <thead className="text-caption uppercase text-eyebrow">
                <tr className="border-b border-line">
                  <th className="py-3 pe-4 text-start font-normal">{d.date}</th>
                  <th className="py-3 pe-4 text-start font-normal">{t.contact.name}</th>
                  <th className="py-3 pe-4 text-start font-normal">{t.contact.location}</th>
                  <th className="py-3 pe-4 text-start font-normal">{t.contact.space}</th>
                  <th className="py-3 pe-4 text-start font-normal">{t.contact.contactField}</th>
                  <th className="py-3 text-start font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((q) => (
                  <tr key={q.id} className="border-b border-line/60 align-top">
                    <td className="py-3 pe-4 whitespace-nowrap text-body">{date(q.createdAt)}</td>
                    <td className="py-3 pe-4 text-heading">
                      {q.name}
                      <span className="block text-caption text-eyebrow">
                        {t.contact.kinds[q.kind] ?? q.kind}
                        {q.planSlug ? ` · ${q.planSlug}` : ""}
                      </span>
                    </td>
                    <td className="py-3 pe-4 text-body">{q.location}</td>
                    <td className="py-3 pe-4 text-body">{q.space}</td>
                    <td className="py-3 pe-4 text-body" dir="ltr">{q.contact}</td>
                    <td className="py-3">
                      {isAdmin ? (
                        <QuoteStatusSelect id={q.id} status={q.status} locale={locale} />
                      ) : (
                        <span className="text-body">{d.status[q.status] ?? q.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {isAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title={d.subscribers}>
            {subscribers.length === 0 ? (
              <Empty text={d.empty} />
            ) : (
              <ul className="divide-y divide-line/60">
                {subscribers.map((s) => (
                  <li key={s.id} className="flex justify-between gap-4 py-3 text-b4">
                    <span className="truncate text-heading" dir="ltr">{s.email}</span>
                    <span className="shrink-0 text-body">{date(s.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title={d.alerts}>
            {alerts.length === 0 ? (
              <Empty text={d.empty} />
            ) : (
              <ul className="divide-y divide-line/60">
                {alerts.map((a) => (
                  <li key={a.id} className="py-3 text-b4">
                    <div className="flex justify-between gap-4">
                      <span className="text-heading">{a.room.name}</span>
                      <span className={a.resolvedAt ? "text-body" : "text-warn"}>
                        {a.resolvedAt ? d.resolved : d.active}
                        {a.simulated ? ` (${d.simulated})` : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-caption text-body">
                      {date(a.createdAt)} · {a.message}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[12px] bg-tile px-5 py-4">
      <p className="text-caption uppercase text-eyebrow">{label}</p>
      <p className="mt-2 text-b2 text-heading">{value}</p>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-[18px] border border-line bg-card px-5 py-6 sm:px-7">
      <h2 className="mb-4 text-b3 text-heading">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-6 text-b4 text-body">{text}</p>;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-72" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-80 rounded-[18px]" />
    </div>
  );
}
