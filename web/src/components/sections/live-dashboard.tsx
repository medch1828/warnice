"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getDictionary, intlLocale, type Locale } from "@/lib/i18n";
import { Skeleton } from "../ui/skeleton";
import { ThemedIcon, icons } from "../ui/themed-icon";

type Snapshot = {
  room: {
    slug: string;
    name: string;
    online: boolean;
    tempMin: number;
    tempMax: number;
    tempAlert: number;
    humidityMin: number;
    humidityMax: number;
    cameraFeeds: number;
    doorClosed: boolean;
    noseStatus: "OK" | "ODOR";
  };
  latest: { temperature: number; humidity: number; recordedAt: string } | null;
  history: (number | null)[];
  activeAlert: { id: string; message: string } | null;
};

const POLL_MS = 5000;

export function LiveDashboard({ locale, roomSlug }: { locale: Locale; roomSlug: string }) {
  const t = getDictionary(locale).live;
  const errors = getDictionary(locale).errors;
  const [data, setData] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const errorShown = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${roomSlug}/live`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Snapshot);
      setFailed(false);
      errorShown.current = false;
    } catch {
      setFailed(true);
      if (!errorShown.current) {
        toast.error(t.loadError);
        errorShown.current = true;
      }
    }
  }, [roomSlug, t.loadError]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  async function toggleAlert() {
    if (!data) return;
    setBusy(true);
    try {
      const res = data.activeAlert
        ? await fetch(`/api/rooms/${roomSlug}/alerts/${data.activeAlert.id}`, { method: "PATCH" })
        : await fetch(`/api/rooms/${roomSlug}/alerts`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? errors.generic);
      }
      if (data.activeAlert) toast.success(t.alertResolved);
      else toast.warning(t.alertRaised);
      await load();
    } catch (e) {
      toast.error(e instanceof Error && e.message !== "Failed to fetch" ? e.message : errors.network);
    } finally {
      setBusy(false);
    }
  }

  const num = (v: number, digits = 1) =>
    new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: digits, maximumFractionDigits: digits })
      .format(v)
      .replace("−", "-");

  const alert = data?.activeAlert ?? null;
  const center = data ? (data.room.tempMin + data.room.tempMax) / 2 : 0;

  return (
    <div
      aria-live="polite"
      className="relative w-full overflow-hidden rounded-[20px] border border-line bg-card px-[14px] pb-[14px] pt-[21px] shadow-[0px_18px_48px_0px_rgba(41,59,92,0.1)] sm:ps-[23px] sm:pe-[25px]"
    >
      {/* Header */}
      <div className="flex items-start gap-3 sm:gap-[18px]">
        <ThemedIcon {...icons.snowflake} size={32} className="mt-[5px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[18px] leading-[1.2] text-heading sm:text-b3">{data?.room.name ?? "Chambre froide 02"}</p>
          <p className="mt-[7px] text-b4 text-eyebrow">• {data && !data.room.online ? t.offline : t.online}</p>
        </div>
        <p className="mt-3 flex shrink-0 items-center gap-1 text-caption text-eyebrow sm:w-[110px]">
          <span className="animate-pulse-dot">•</span> {t.direct}
        </p>
      </div>

      {/* Tiles */}
      <div className="mt-[24px] grid grid-cols-1 gap-x-[18px] gap-y-[14px] sm:grid-cols-2">
        {!data ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[136px]" />)
        ) : (
          <>
            <Tile
              icon={<ThemedIcon {...icons.heroTemperature} size={20} />}
              label={t.temperature}
              value={data.latest ? `${num(data.latest.temperature)} °C` : "—"}
              caption={`${t.target} ${num(data.room.tempMin, 0)} ${t.to} ${num(data.room.tempMax, 0)} °C`}
              warn={Boolean(alert)}
            />
            <Tile
              icon={<ThemedIcon {...icons.heroWaterdrop} size={20} />}
              label={t.humidity}
              value={data.latest ? `${Math.round(data.latest.humidity)} %` : "—"}
              caption={`${t.target} ${data.room.humidityMin} ${t.to} ${data.room.humidityMax} %`}
            />
            <Tile
              icon={<ThemedIcon {...icons.heroWind} size={20} />}
              label={t.nose}
              value={data.room.noseStatus === "OK" ? t.noseOk : t.noseBad}
              caption={data.room.noseStatus === "OK" ? t.noseOkDetail : t.noseBadDetail}
              warn={data.room.noseStatus !== "OK"}
            />
            <Tile
              panel
              icon={<ThemedIcon {...icons.cameraOnPanel} size={20} />}
              label={t.camera}
              value={t.feeds(data.room.cameraFeeds)}
              caption={data.room.doorClosed ? t.doorClosed : t.doorOpen}
            />
          </>
        )}
      </div>

      {/* 24 h history */}
      <div className="mt-[30px] h-[112px] rounded-[10px] bg-tile px-[14px] pt-[12px]">
        <div className="flex justify-between gap-2 text-caption text-body">
          <span>{t.history}</span>
          <span className="w-[105px] shrink-0">
            {t.threshold} {data ? num(data.room.tempAlert, 0) : "-12"} °C
          </span>
        </div>
        <div className="relative mt-1 h-[70px]" role="img" aria-label={t.history}>
          <div className="absolute inset-0 grid grid-cols-12 gap-[4px]">
            {(data?.history ?? Array<number | null>(12).fill(null)).map((v, i) => {
              const top = v === null ? null : Math.min(64, Math.max(0, 37 - (v - center) * 15));
              return (
                <div key={i} className="relative">
                  {top !== null && (
                    <div
                      className={`absolute inset-x-0 h-[3px] rounded-[1px] transition-[top] duration-700 ${
                        v !== null && data && v > data.room.tempAlert ? "bg-warn" : "bg-chart"
                      }`}
                      style={{ top }}
                      title={`${num(v as number)} °C`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-[13px] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className={`text-caption ${alert ? "text-warn" : failed ? "text-warn" : "text-body"}`}>
          {alert ? alert.message : failed ? t.loadError : t.allGood}
        </p>
        <button
          type="button"
          onClick={toggleAlert}
          disabled={!data || busy}
          className={`h-10 w-full shrink-0 rounded-[10px] px-5 text-b4 transition hover:brightness-105 disabled:opacity-60 sm:w-[200px] ${
            alert ? "bg-warn text-white dark:text-navy" : "bg-btn-soft text-btn-soft-text"
          }`}
        >
          {alert ? t.resolve : t.simulate}
        </button>
      </div>
    </div>
  );
}

function Tile({
  icon,
  label,
  value,
  caption,
  panel,
  warn,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  caption: string;
  panel?: boolean;
  warn?: boolean;
}) {
  return (
    <div
      className={`h-[136px] rounded-[12px] px-[14px] pt-[15px] ${panel ? "bg-panel" : warn ? "bg-warn-soft" : "bg-tile"}`}
    >
      <div className="flex items-center gap-2">
        {icon}
        <span className={`text-b4 ${panel ? "text-blue-50" : "text-body"}`}>{label}</span>
      </div>
      <p className={`mt-[15px] truncate text-b2 ${panel ? "text-blue-50" : warn ? "text-warn" : "text-heading"}`}>{value}</p>
      <p className={`mt-[15px] truncate text-caption ${panel ? "text-blue-100" : "text-body"}`}>{caption}</p>
    </div>
  );
}
