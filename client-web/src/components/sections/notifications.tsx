"use client";

import { Icon } from "@/components/ui/icon";
import { Feature, Section, SectionIntro } from "@/components/ui/layout";
import { usePolling } from "@/lib/client";
import { formatDate, formatTime } from "@/lib/format";
import type { AlertItem } from "@/lib/alerts";

const ICON: Record<string, string> = {
  HIGH_TEMPERATURE: "alert-temperature",
  HUMIDITY: "mon-waterdrop",
  DOOR_OPEN: "alert-door",
  POWER_LOSS: "mon-power",
  CONNECTION_LOST: "mon-wifi",
  SHELF_LIFE: "alert-calendar",
};

function AlertCard({ alert }: { alert: AlertItem }) {
  const critical = alert.severity === "CRITICAL";
  const icon = critical && alert.type === "HIGH_TEMPERATURE" ? "alert-temperature-light" : (ICON[alert.type] ?? "alert-bell");
  return (
    <li className={`flex items-start gap-[14px] rounded-[6px] p-[18px] ${critical ? "bg-navy" : "bg-blue-50"}`}>
      <Icon name={icon} size={24} className="size-6" />
      <div className="flex min-w-0 flex-1 flex-col gap-[9px]">
        <p className={`text-b4 ${critical ? "text-blue-50" : "text-navy"}`}>
          {critical && <span className="sr-only">Critical: </span>}
          {alert.title}
        </p>
        <p className={`text-caption ${critical ? "text-blue-100" : "text-blue-700"}`}>{alert.context}</p>
        <p className={`text-b4 ${critical ? "text-blue-50" : "text-body"}`}>{alert.message}</p>
        <p className={`text-caption ${critical ? "text-blue-100" : "text-body"}`}>
          <time dateTime={alert.createdAt}>{formatTime(alert.createdAt)}</time> · {alert.categoryLabel}
        </p>
      </div>
    </li>
  );
}

export function Notifications({ initial }: { initial: AlertItem[] }) {
  const { data: alerts } = usePolling<AlertItem[]>("/api/alerts", initial, 30_000);
  return (
    <Section id="alerts" className="bg-blue-50" innerClassName="flex flex-col gap-9 py-16 md:py-20" label="Smart notifications">
      <SectionIntro
        title="The right alert. Before a bigger loss."
        lead="Know when storage conditions need attention, and see which rooms and batches could be affected."
      />
      <div className="flex flex-col gap-12 lg:flex-row lg:items-center lg:gap-16">
        <div className="flex flex-col gap-7 lg:w-[40%] xl:w-[512px] xl:shrink-0">
          <Feature
            icon={<Icon name="alert-temperature" size={28} />}
            title="Environmental conditions"
            text="High temperature or humidity outside its target range. Get notified when a threshold is exceeded or a sensor loses connection."
          />
          <Feature
            icon={<Icon name="alert-power" size={28} />}
            title="Equipment and access"
            text="Power outages, doors left open too long, and cooling units that stop or show anomalous readings."
          />
          <Feature
            icon={<Icon name="alert-box" size={28} />}
            title="Stock that needs a closer look"
            text="Flag batches exposed to unsuitable storage conditions, or approaching the end of their approved shelf life."
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-[18px] rounded-[8px] bg-white p-5 md:p-7">
          <div className="flex items-start gap-3">
            <Icon name="alert-bell" />
            <h3 className="min-w-0 flex-1 text-b3 text-navy">Needs your attention</h3>
            <p className="text-caption whitespace-nowrap text-body" aria-live="polite">
              {alerts.length} alert{alerts.length === 1 ? "" : "s"}
            </p>
          </div>
          {alerts.length ? (
            <ul className="flex flex-col gap-[18px]">
              {alerts.slice(0, 5).map((a) => (
                <AlertCard key={a.id} alert={a} />
              ))}
            </ul>
          ) : (
            <p className="rounded-[6px] bg-blue-50 p-[18px] text-b4 text-body">
              All rooms are within their targets. Nothing needs your attention.
            </p>
          )}
          <p className="text-caption text-body">Example alerts · {formatDate(new Date())} · Review in context, not in isolation.</p>
        </div>
      </div>
    </Section>
  );
}
