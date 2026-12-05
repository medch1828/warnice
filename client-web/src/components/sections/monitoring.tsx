"use client";

import { useEffect, useRef, useState } from "react";
import { TemperatureChart } from "@/components/sections/temperature-chart";
import { Icon } from "@/components/ui/icon";
import { Section, SectionIntro } from "@/components/ui/layout";
import { focus } from "@/components/ui/styles";
import { apiGet, usePolling } from "@/lib/client";
import type { Period } from "@/lib/domain";
import { formatAgo, formatTemp, formatTempRange } from "@/lib/format";
import type { RoomHistory, RoomLive } from "@/lib/rooms";

const PERIOD_LABEL: Record<Period, string> = { "24h": "24 hours", "7d": "7 days" };

function StatusRow({ icon, label, value, alert = false }: { icon: string; label: string; value: string; alert?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Icon name={icon} />
      <p className="min-w-0 flex-1 text-b4 text-body">{label}</p>
      <p className={`text-b4 whitespace-nowrap ${alert ? "text-danger" : "text-navy"}`}>{value}</p>
    </div>
  );
}

function PeriodSelect({ value, onChange, busy }: { value: Period; onChange: (p: Period) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Period: ${PERIOD_LABEL[value]}`}
        onClick={() => setOpen((v) => !v)}
        className={`${focus} flex items-center gap-2 rounded-[4px] text-b4 text-body transition-colors hover:text-navy ${busy ? "opacity-60" : ""}`}
      >
        {PERIOD_LABEL[value]}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 z-20 mt-2 w-36 animate-pop-in overflow-hidden rounded-[6px] border border-blue-100 bg-white py-1 shadow-card">
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
            <li key={p}>
              <button
                type="button"
                role="option"
                aria-selected={p === value}
                onClick={() => {
                  setOpen(false);
                  onChange(p);
                }}
                className={`w-full px-4 py-2 text-left text-b4 transition-colors hover:bg-blue-50 ${p === value ? "text-navy" : "text-body"}`}
              >
                {PERIOD_LABEL[p]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Monitoring({ initialLive, initialHistory }: { initialLive: RoomLive; initialHistory: RoomHistory }) {
  const code = initialLive.code;
  const { data: live } = usePolling<RoomLive>(`/api/rooms/${code}/live`, initialLive, 20_000);
  const [period, setPeriod] = useState<Period>("24h");
  const { data: history, setData: setHistory } = usePolling<RoomHistory>(
    `/api/rooms/${code}/readings?period=${period}`,
    initialHistory,
    60_000,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changePeriod = async (p: Period) => {
    if (p === period) return;
    setBusy(true);
    setError(null);
    try {
      setHistory(await apiGet<RoomHistory>(`/api/rooms/${code}/readings?period=${p}`));
      setPeriod(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this period.");
    } finally {
      setBusy(false);
    }
  };

  const r = live.reading;
  const humidityOut = !!r && (r.humidity < live.humidityMin || r.humidity > live.humidityMax);

  return (
    <Section id="monitoring" className="bg-blue-50" innerClassName="flex flex-col gap-9 py-16 md:py-20" label="Real-time monitoring">
      <SectionIntro
        title="Stay ahead of every change."
        lead="Follow room conditions as they happen. Understand what changed, when it changed and what needs attention."
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
        <div className={`flex min-w-0 flex-col gap-[22px] rounded-[8px] bg-white p-5 transition-opacity md:p-7 lg:w-[64%] xl:w-[846px] xl:shrink-0 ${busy ? "opacity-70" : ""}`}>
          <div className="flex items-start gap-6">
            <h3 className="min-w-0 flex-1 text-b3 text-navy">Temperature history</h3>
            <PeriodSelect value={period} onChange={changePeriod} busy={busy} />
          </div>
          <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2">
            <Icon name="mon-temperature" size={28} />
            <p className="min-w-0 flex-1 whitespace-nowrap text-b2 text-navy tabular-nums">{r ? formatTemp(r.temperature) : "—"}</p>
            <p className="text-caption whitespace-nowrap text-body">Target range: {formatTempRange(live.tempMin, live.tempMax)}</p>
          </div>
          <TemperatureChart history={history} />
          {error ? (
            <p role="alert" className="text-caption text-danger">
              {error}
            </p>
          ) : (
            <p className="text-caption text-body">Example readings · Review historical variations for each connected sensor.</p>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5 rounded-[8px] bg-white p-5 md:p-7">
          <h3 className="text-b3 text-navy">Live room status</h3>
          <StatusRow icon="mon-waterdrop" label="Humidity" value={r ? `${r.humidity}%` : "—"} alert={humidityOut} />
          <StatusRow icon="mon-power" label="Electricity" value={r?.powerOn === false ? "Outage" : "Available"} alert={r?.powerOn === false} />
          <StatusRow icon="mon-door" label="Door" value={r?.doorOpen ? "Open" : "Closed"} alert={!!r?.doorOpen} />
          <StatusRow icon="mon-wind" label="Cooling unit" value={r?.coolingOn === false ? "Stopped" : "Running"} alert={r?.coolingOn === false} />
          <StatusRow icon="mon-settings" label="Compressor" value={r?.compressorOn === false ? "Stopped" : "Running"} alert={r?.compressorOn === false} />
          <div className="bg-blue-50 p-4">
            <p className="text-caption text-body">
              {live.online
                ? `Equipment status is shown when connected. ${live.code} · updated ${r ? formatAgo(r.recordedAt) : ""}.`
                : `${live.code} is not reporting. Last reading ${r ? formatAgo(r.recordedAt) : "never"}.`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        {[
          { icon: "mon-history", title: "Keep the complete history", text: "Compare readings and variations over time, not just the latest value." },
          { icon: "mon-danger", title: "Know when a limit is crossed", text: "Receive an alert when temperature or humidity exceeds your thresholds." },
          { icon: "mon-wifi", title: "Notice a lost connection", text: "Identify disconnected sensors so missing data never looks like normal operation." },
        ].map((f) => (
          <div key={f.title} className="flex items-start gap-4">
            <Icon name={f.icon} />
            <div className="flex min-w-0 flex-1 flex-col gap-[10px] text-b4">
              <h3 className="text-navy">{f.title}</h3>
              <p className="text-body">{f.text}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
