"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { AddShipmentDialog } from "@/components/sections/add-shipment-dialog";
import { Icon } from "@/components/ui/icon";
import { Section, SectionIntro } from "@/components/ui/layout";
import { btnPrimary, focus } from "@/components/ui/styles";
import { apiGet } from "@/lib/client";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/domain";
import { formatDate, formatInt, formatKg } from "@/lib/format";
import type { RoomSummary } from "@/lib/rooms";
import type { BatchDetail, BatchRow } from "@/lib/stock";

const COLS = "xl:grid-cols-[220px_230px_172px_160px_210px_208px] lg:grid-cols-[1.1fr_1.15fr_0.9fr_0.85fr_1.05fr_1fr]";

function Cell({ label, main, sub }: { label: string; main: string; sub?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-caption text-body lg:hidden">{label}</span>
      <span className="text-b4 text-navy">{main}</span>
      {sub && <span className="text-caption text-body">{sub}</span>}
    </div>
  );
}

function MovementCard({ icon, label, kg, units, unit }: { icon: string; label: string; kg: number; units: number; unit: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[10px] rounded-[6px] bg-white p-4">
      <Icon name={icon} />
      <p className="text-caption text-body">{label}</p>
      <p className="text-b3 text-navy tabular-nums">{formatKg(kg)}</p>
      <p className="text-caption text-body">
        {formatInt(units)} {unit}
      </p>
    </div>
  );
}

export function Stock({
  initialBatches,
  initialDetail,
  rooms,
}: {
  initialBatches: BatchRow[];
  initialDetail: BatchDetail | null;
  rooms: RoomSummary[];
}) {
  const [batches, setBatches] = useState(initialBatches);
  const [filter, setFilter] = useState<Category | null>(null);
  const [detail, setDetail] = useState<BatchDetail | null>(initialDetail);
  const [selected, setSelected] = useState<string | null>(initialDetail?.lotCode ?? null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [roomList, setRoomList] = useState(rooms);

  const loadList = useCallback(async (category: Category | null) => {
    setLoadingList(true);
    try {
      const rows = await apiGet<BatchRow[]>(`/api/batches${category ? `?category=${category}` : ""}`);
      setBatches(rows);
      return rows;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load the stock register.");
      return null;
    } finally {
      setLoadingList(false);
    }
  }, []);

  const select = useCallback(async (lot: string) => {
    setSelected(lot);
    setLoadingDetail(true);
    try {
      setDetail(await apiGet<BatchDetail>(`/api/batches/${lot}`));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load this batch.");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const toggleFilter = async (c: Category) => {
    const next = filter === c ? null : c;
    setFilter(next);
    await loadList(next);
  };

  const onCreated = async (batch: BatchDetail) => {
    setDialogOpen(false);
    toast.success(`${batch.lotCode} registered in ${batch.roomCode}.`);
    const nextFilter = filter && filter !== batch.category ? null : filter;
    setFilter(nextFilter);
    await loadList(nextFilter);
    setSelected(batch.lotCode);
    setDetail(batch);
    apiGet<RoomSummary[]>("/api/rooms").then(setRoomList).catch(() => {});
  };

  const t = detail?.totals;

  return (
    <Section id="stock" className="bg-white" innerClassName="flex flex-col gap-9 py-16 md:py-20" label="Stock management">
      <SectionIntro
        title="Trace every batch. From arrival to exit."
        lead="Bring product details, storage locations and stock movements together, with a complete record for every shipment."
      />

      <div className="overflow-hidden rounded-[8px] border border-blue-100 bg-white">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 p-5 md:p-6">
          <Icon name="stock-box" />
          <h3 className="min-w-0 flex-1 text-b3 text-navy">Stock register</h3>
          <div role="group" aria-label="Filter by category" className="flex w-full items-center text-b4 text-body sm:w-auto">
            {CATEGORIES.map((c, i) => (
              <span key={c} className="flex items-center">
                {i > 0 && <span className="px-2" aria-hidden="true">/</span>}
                <button
                  type="button"
                  aria-pressed={filter === c}
                  onClick={() => toggleFilter(c)}
                  className={`${focus} rounded-[3px] underline-offset-4 transition-colors hover:text-navy ${
                    filter === c ? "text-navy underline decoration-blue-600 decoration-2" : ""
                  }`}
                >
                  {CATEGORY_LABEL[c]}
                </button>
              </span>
            ))}
          </div>
          <button type="button" className={`${btnPrimary} p-3`} onClick={() => setDialogOpen(true)}>
            + Add shipment
          </button>
        </div>

        <div className={`hidden bg-blue-50 p-5 text-caption text-body lg:grid ${COLS}`}>
          <span>Product / Type</span>
          <span>Lot / Supplier</span>
          <span>Receiving date</span>
          <span>Available stock</span>
          <span>Room / Location</span>
          <span>Expiry / Shelf life</span>
        </div>

        <ul aria-busy={loadingList} className={`transition-opacity ${loadingList ? "opacity-50" : ""}`}>
          {batches.length === 0 && (
            <li className="p-8 text-center text-b4 text-body">
              No {filter ? CATEGORY_LABEL[filter].toLowerCase() : ""} batches in stock yet.
            </li>
          )}
          {batches.map((b) => {
            const isSelected = b.lotCode === selected;
            return (
              <li key={b.lotCode} className="border-t border-blue-50 first:border-t-0 lg:border-0">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`Show traceability for ${b.lotCode}, ${b.product}`}
                  onClick={() => select(b.lotCode)}
                  className={`${focus} grid w-full grid-cols-2 gap-4 p-5 text-left transition-colors sm:grid-cols-3 lg:gap-0 ${COLS} ${
                    isSelected ? "bg-blue-50" : "bg-white hover:bg-blue-50/60"
                  }`}
                >
                  <Cell label="Product / Type" main={b.categoryLabel} sub={b.product} />
                  <Cell label="Lot / Supplier" main={b.lotCode} sub={b.supplier} />
                  <Cell label="Receiving date" main={formatDate(b.receivedAt)} />
                  <Cell label="Available stock" main={formatKg(b.remainingKg)} sub={`${formatInt(b.remainingUnits)} ${b.unitLabel}`} />
                  <Cell label="Room / Location" main={b.roomCode} sub={b.location} />
                  <Cell label="Expiry / Shelf life" main={b.expiryDate ? formatDate(b.expiryDate) : "Not set"} sub={b.expiryNote} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {detail && t && (
        <div
          aria-live="polite"
          aria-busy={loadingDetail}
          className={`flex flex-col gap-8 rounded-[8px] bg-blue-50 p-5 transition-opacity md:p-7 lg:flex-row ${loadingDetail ? "opacity-60" : ""}`}
        >
          <div className="flex flex-col gap-[18px] lg:w-[30%] xl:w-[394px] xl:shrink-0">
            <div className="flex items-start gap-3">
              <Icon name="stock-barcode" />
              <h3 className="min-w-0 flex-1 text-b3 text-navy">
                {detail.lotCode} · {detail.product}
              </h3>
            </div>
            <p className="text-b4 text-body">
              Supplier: {detail.supplier}
              <br />
              Received: {formatDate(detail.receivedAt)} · {formatInt(detail.received.units)} {detail.unitLabel} /{" "}
              {formatKg(detail.received.kg)}
              <br />
              Stored: {detail.roomCode} · {detail.location.replace(" · ", ", ")}
            </p>
            <p className="text-caption text-body">
              {detail.expiryDate
                ? `${detail.expiryApproved ? "Approved expiry" : "Expiry from approved shelf life"}: ${formatDate(detail.expiryDate)}.`
                : "Record an expiration date or an approved shelf life whenever available."}
            </p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-[18px]">
            <h3 className="text-b3 text-navy">Every movement accounted for</h3>
            <div className="grid grid-cols-2 gap-4 md:flex">
              <MovementCard icon="stock-box" label="Remaining" kg={t.remaining.kg} units={t.remaining.units} unit={detail.unitLabel} />
              <MovementCard icon="stock-delivery" label="Dispatched" kg={t.dispatched.kg} units={t.dispatched.units} unit={detail.unitLabel} />
              <MovementCard icon="stock-scale" label="Sold" kg={t.sold.kg} units={t.sold.units} unit={detail.unitLabel} />
              <MovementCard icon="stock-danger" label="Discarded" kg={t.discarded.kg} units={t.discarded.units} unit={detail.unitLabel} />
            </div>
            <p className="text-caption text-body">
              Received {formatKg(detail.received.kg)} = remaining + dispatched + sold + discarded.
            </p>
          </div>
        </div>
      )}

      <p className="text-caption text-body">
        Illustrative inventory and dates. Storage requirements and approved shelf life are set for each product.
      </p>

      <AddShipmentDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onCreated={onCreated} rooms={roomList} />
    </Section>
  );
}
