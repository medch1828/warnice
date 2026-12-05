"use client";

import { useId, useMemo, useState } from "react";
import { formatTemp, formatTempTick, formatTime, formatDate } from "@/lib/format";
import type { RoomHistory } from "@/lib/rooms";

const W = 734;
const H = 180;

/**
 * Temperature history: area + line (Figma: line #47649B, area #F0F4FB), three grid lines
 * labelled with the top, middle and bottom of the scale. The scale is the room's target range,
 * widened when readings leave it, so an excursion is visibly outside the band.
 */
export function TemperatureChart({ history }: { history: RoomHistory }) {
  const gradientId = useId();
  const [hover, setHover] = useState<number | null>(null);

  const { points, top, bottom, ticks } = useMemo(() => {
    const values = history.points.map((p) => p.temperature);
    const top = Math.max(history.tempMax, ...(values.length ? [Math.ceil(Math.max(...values))] : []));
    const bottom = Math.min(history.tempMin, ...(values.length ? [Math.floor(Math.min(...values))] : []));
    const from = new Date(history.from).getTime();
    const span = new Date(history.to).getTime() - from;
    const points = history.points.map((p) => ({
      ...p,
      x: ((new Date(p.at).getTime() - from) / span) * W,
      y: ((top - p.temperature) / (top - bottom || 1)) * H,
    }));
    return { points, top, bottom, ticks: [top, (top + bottom) / 2, bottom] };
  }, [history]);

  const line = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = points.length ? `${line} L${points.at(-1)!.x.toFixed(1)},${H} L${points[0].x.toFixed(1)},${H} Z` : "";
  const bandTop = ((top - history.tempMax) / (top - bottom || 1)) * H;
  const bandBottom = ((top - history.tempMin) / (top - bottom || 1)) * H;
  const active = hover !== null ? points[hover] : null;

  const labels =
    history.period === "24h"
      ? [0, 0.25, 0.5, 0.75, 1].map((f) => formatTime(new Date(new Date(history.from).getTime() + f * 24 * 3_600_000)))
      : [0, 0.25, 0.5, 0.75, 1].map((f) =>
          formatDate(new Date(new Date(history.from).getTime() + f * 7 * 86_400_000)).slice(0, 6),
        );

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i;
    });
    setHover(best);
  };

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex items-start gap-4">
        <div className="flex h-[180px] w-10 shrink-0 flex-col justify-between text-caption text-body" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {formatTempTick(Math.round(t * 10) / 10)}
            </span>
          ))}
        </div>
        <div className="relative h-[180px] min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full touch-none overflow-visible"
            role="img"
            aria-label={`Temperature over the last ${history.period === "24h" ? "24 hours" : "7 days"}, between ${history.min !== null ? formatTemp(history.min) : "no data"} and ${history.max !== null ? formatTemp(history.max) : "no data"}.`}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <clipPath id={gradientId}>
                <rect x="0" y="0" width={W} height={H} />
              </clipPath>
            </defs>
            {(top > history.tempMax || bottom < history.tempMin) && (
              <rect x="0" y={bandTop} width={W} height={bandBottom - bandTop} fill="#f0f4fb" opacity="0.6" />
            )}
            {[0, H / 2, H].map((y) => (
              <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="#cfdcf4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            <g clipPath={`url(#${gradientId})`}>
              <path d={area} fill="#f0f4fb" />
            </g>
            <path
              d={line}
              fill="none"
              stroke="#47649b"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {active && (
              <line x1={active.x} x2={active.x} y1="0" y2={H} stroke="#83a4e2" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          {active && (
            <>
              <span
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-700 shadow"
                style={{ left: `${(active.x / W) * 100}%`, top: `${(active.y / H) * 100}%` }}
              />
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 animate-fade-in whitespace-nowrap rounded-[6px] bg-navy px-3 py-2 text-caption text-blue-50 shadow-card"
                style={{
                  left: `clamp(60px, ${(active.x / W) * 100}%, calc(100% - 60px))`,
                  top: active.y > H / 2 ? `calc(${(active.y / H) * 100}% - 52px)` : `calc(${(active.y / H) * 100}% + 12px)`,
                }}
              >
                <span className="block text-b4">{formatTemp(active.temperature)}</span>
                {history.period === "24h" ? formatTime(active.at) : `${formatDate(active.at)} ${formatTime(active.at)}`} ·{" "}
                {active.humidity}% RH
              </div>
            </>
          )}
          {!points.length && (
            <p className="absolute inset-0 flex items-center justify-center text-caption text-body">No readings in this period.</p>
          )}
        </div>
      </div>
      <div className="flex justify-between text-caption whitespace-nowrap text-body" aria-hidden="true">
        {labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}
