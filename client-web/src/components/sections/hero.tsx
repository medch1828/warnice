"use client";

import { Icon } from "@/components/ui/icon";
import { Section } from "@/components/ui/layout";
import { btnPrimary, link } from "@/components/ui/styles";
import { formatAgo, formatPercentRange, formatTemp, formatTempRange } from "@/lib/format";
import { usePolling } from "@/lib/client";
import type { Overview } from "@/lib/overview";

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 rounded-[4px] bg-blue-50 p-2 text-caption text-blue-700">{children}</span>;
}

function Status({ icon, label }: { icon: string; label: string }) {
  return (
    <span className="flex items-center gap-[6px] text-caption text-body">
      <Icon name={icon} size={18} />
      {label}
    </span>
  );
}

export function Hero({ initial }: { initial: Overview }) {
  const { data, error } = usePolling<Overview>("/api/overview", initial, 20_000);
  const { room, batchesToReview } = data;
  const r = room.reading;
  const roomNumber = room.code.split("-")[1]?.slice(-2) ?? room.code;

  return (
    <Section id="top" className="bg-blue-50" innerClassName="pb-16 pt-12 md:pt-[76px]" label="Introduction">
      <div className="flex flex-col items-stretch gap-12 lg:flex-row lg:items-center lg:gap-16">
        <div className="flex flex-col gap-6 lg:w-[46%] xl:w-[616px] xl:shrink-0">
          <h1 className="text-[40px] font-bold leading-[1.2] text-navy md:text-[52px] xl:text-t3">
            Protect your stock.
            <br />
            Not just your
            <br />
            temperature.
          </h1>
          <p className="text-[18px] leading-[1.2] text-body md:text-b3">
            One platform to monitor your cold rooms, trace every batch and turn storage data into decisions that reduce losses.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-[22px]">
            <a href="#platform" className={`${link} text-b4 text-navy underline-offset-4 hover:underline`}>
              Explore the platform
            </a>
            <a href="#demo" className={`${btnPrimary} px-6 py-[18px] whitespace-pre`}>
              {"Book a demo  →"}
            </a>
          </div>
        </div>

        <div
          className="flex min-w-0 flex-1 flex-col gap-[18px] rounded-[10px] bg-white p-5 shadow-card md:p-6"
          aria-label="Product preview: live overview"
        >
          <div className="flex items-center gap-4">
            <Icon name="hero-snowflake" />
            <p className="min-w-0 flex-1 text-b4 text-navy">Your cold chain, at a glance</p>
            <Chip>DEMO DATA</Chip>
          </div>
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-b3 text-navy">Cold room {roomNumber}</p>
            <Chip>
              <span className="flex items-center gap-1.5">
                <span
                  className={`size-1.5 rounded-full ${room.online ? "bg-blue-600" : "bg-danger"}`}
                  aria-hidden="true"
                />
                {room.online ? "Online" : "Offline"}
              </span>
            </Chip>
          </div>
          <p className="text-caption text-body">
            {room.code} · {room.site} · {room.storageType === "NEGATIVE" ? "Negative" : "Positive"} room
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 flex-col gap-[10px] rounded-[6px] bg-blue-50 p-4">
              <div className="flex items-start gap-2">
                <Icon name="hero-temperature" />
                <p className="flex-1 text-b4 text-body">Temperature</p>
              </div>
              <p className="text-b2 text-navy tabular-nums" aria-live="polite">
                {r ? formatTemp(r.temperature) : "—"}
              </p>
              <p className="text-caption text-body">Target: {formatTempRange(room.tempMin, room.tempMax)}</p>
            </div>
            <div className="flex flex-1 flex-col gap-[10px] rounded-[6px] bg-blue-50 p-4">
              <div className="flex items-start gap-2">
                <Icon name="hero-waterdrop" />
                <p className="flex-1 text-b4 text-body">Humidity</p>
              </div>
              <p className="text-b2 text-navy tabular-nums">{r ? `${r.humidity}%` : "—"}</p>
              <p className="text-caption text-body">Target: {formatPercentRange(room.humidityMin, room.humidityMax)}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-start gap-2">
            <Status icon="hero-door" label={r?.doorOpen ? "Door open" : "Door closed"} />
            <Status icon="hero-power" label={r?.powerOn === false ? "Power off" : "Power on"} />
            <Status icon="hero-wind" label={r?.coolingOn === false ? "Cooling off" : "Cooling on"} />
          </div>

          <a
            href="#ai"
            className={`${link} group flex items-start gap-3 rounded-[6px] bg-navy p-4 transition-colors hover:bg-blue-900`}
          >
            <Icon name="hero-sparkles" />
            <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
              <span className="text-b4 text-blue-50">Know which batch needs you next.</span>
              <span className="text-caption text-blue-100">
                {batchesToReview === 0
                  ? "No batch needs a review · View risk analysis"
                  : `${batchesToReview} batch${batchesToReview === 1 ? "" : "es"} to review · View risk analysis`}{" "}
                <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
              </span>
            </span>
          </a>

          <div className="flex items-start gap-2">
            <Icon name="hero-history" size={16} />
            <p className="flex-1 text-caption text-body">
              {error ? "Connection lost · showing the last values" : `Last synced ${r ? formatAgo(r.recordedAt) : "never"}`} ·
              Illustrative dashboard
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}
