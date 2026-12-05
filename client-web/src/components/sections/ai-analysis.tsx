"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { focus } from "@/components/ui/styles";
import { usePolling } from "@/lib/client";
import { formatDate, formatKg } from "@/lib/format";
import type { BatchRisk } from "@/lib/risk";

const CAPABILITIES = [
  { icon: "ai-box", title: "Assess every batch", text: "Correlate room conditions with entry date, product type and quantity to detect abnormal exposure." },
  { icon: "ai-danger", title: "Explain the risk", text: "Rank products by risk and make the reasons behind each alert clear and actionable." },
  { icon: "ai-history", title: "Improve over time", text: "Analyze issue history to spot recurring problems and recommend ways to reduce losses." },
];

export function AiAnalysis({ initial }: { initial: BatchRisk[] }) {
  const { data: risks } = usePolling<BatchRisk[]>("/api/insights/risk", initial, 60_000);
  const [selectedLot, setSelectedLot] = useState<string | null>(initial[0]?.lotCode ?? null);
  const selected = risks.find((r) => r.lotCode === selectedLot) ?? risks[0] ?? null;

  return (
    <section id="ai" aria-label="AI stock analysis" className="bg-navy">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-5 py-16 md:px-10 md:py-20 xl:px-[60px]">
        <div className="flex flex-col gap-[18px]">
          <h2 className="text-[32px] leading-[1.2] text-blue-50 md:text-[38px] xl:text-b1">From room data to stock intelligence.</h2>
          <p className="max-w-[950px] text-[18px] leading-[1.2] text-blue-100 md:text-b3">
            Understand which batches are at risk, why they need attention and what you can do next.
          </p>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
          <div className="flex flex-col gap-[22px] rounded-[8px] bg-white p-5 md:p-7 lg:w-[38%] xl:w-[496px] xl:shrink-0">
            <div className="flex items-start gap-3">
              <Icon name="ai-graph" />
              <h3 className="min-w-0 flex-1 text-b3 text-navy">Batch risk overview</h3>
            </div>
            <p className="text-b4 text-body">Prioritize by conditions, not guesswork.</p>
            {risks.length === 0 && <p className="rounded-[6px] bg-blue-50 p-4 text-b4 text-body">No batches in stock to analyze.</p>}
            <ol className="flex flex-col gap-[22px]">
              {risks.slice(0, 5).map((r, i) => {
                const active = r.lotCode === selected?.lotCode;
                return (
                  <li key={r.lotCode}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedLot(r.lotCode)}
                      className={`${focus} flex w-full items-start gap-4 rounded-[6px] bg-blue-50 p-4 text-left ring-inset transition-shadow ${
                        active ? "ring-2 ring-blue-600" : "hover:ring-1 hover:ring-blue-400"
                      }`}
                    >
                      <span className="text-b3 text-blue-700">{String(i + 1).padStart(2, "0")}</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-[10px]">
                        <span className="text-b3 text-navy">{r.product}</span>
                        <span className="text-caption text-body">
                          {r.lotCode} · {r.roomCode} · {formatKg(r.remainingKg)}
                        </span>
                        <span className="text-caption text-blue-700">
                          {r.level} · {r.status}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="text-caption text-body">Illustrative risk levels · {formatDate(new Date())}</p>
          </div>

          {selected && (
            <div
              key={selected.lotCode}
              aria-live="polite"
              className="flex min-w-0 flex-1 animate-fade-in flex-col gap-6 rounded-[8px] bg-blue-900 p-5 md:p-7"
            >
              <div className="flex items-start gap-3">
                <Icon name="ai-sparkles" />
                <h3 className="min-w-0 flex-1 text-b3 text-blue-50">
                  {selected.level === "LOW" ? `Why ${selected.lotCode} is stable` : `Why ${selected.lotCode} needs a review`}
                </h3>
              </div>
              <p className="text-caption text-blue-100">CONTEXT CONNECTED TO THIS BATCH</p>
              <div className="grid grid-cols-3 gap-5">
                {[
                  ["Product", selected.product],
                  ["Received", formatDate(selected.receivedAt)],
                  ["Quantity", formatKg(selected.remainingKg)],
                ].map(([label, value]) => (
                  <div key={label} className="flex min-w-0 flex-col gap-[10px]">
                    <p className="text-caption text-blue-100">{label}</p>
                    <p className="text-b4 text-blue-50">{value}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-3 rounded-[6px] bg-navy p-5 text-b4">
                <p className="text-blue-50">What changed</p>
                <p className="text-blue-100">{selected.whatChanged}</p>
              </div>
              <p className="text-caption text-blue-100">RECOMMENDED NEXT STEPS</p>
              <ol className="flex flex-col gap-6 text-b4">
                {selected.recommendations.map((step, i) => (
                  <li key={step} className="flex items-start gap-[14px]">
                    <span className="text-blue-100">{i + 1}</span>
                    <span className="min-w-0 flex-1 text-blue-50">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="text-caption text-blue-100">Possible cause, not a confirmed diagnosis.</p>
            </div>
          )}
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {CAPABILITIES.map((f) => (
            <div key={f.title} className="flex flex-col gap-4">
              <Icon name={f.icon} />
              <h3 className="text-b3 text-blue-50">{f.title}</h3>
              <p className="text-b4 text-blue-100">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
