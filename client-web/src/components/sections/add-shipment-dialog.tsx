"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Icon } from "@/components/ui/icon";
import { btnPrimary, field, focus } from "@/components/ui/styles";
import { ApiError, apiPost } from "@/lib/client";
import { CATEGORIES, CATEGORY_LABEL, UNIT_LABELS, type Category } from "@/lib/domain";
import { formatInt, TIME_ZONE } from "@/lib/format";
import type { RoomSummary } from "@/lib/rooms";
import type { BatchDetail } from "@/lib/stock";
import { shipmentSchema } from "@/lib/validation";

type Errors = Record<string, string[] | undefined>;

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

const empty = () => ({
  category: "" as Category | "",
  product: "",
  lotCode: "",
  supplier: "",
  roomCode: "",
  location: "",
  receivedAt: today(),
  quantityKg: "",
  units: "",
  unitLabel: "cartons" as (typeof UNIT_LABELS)[number],
  expiryMode: "date" as "date" | "shelfLife",
  expiryDate: "",
  shelfLifeDays: "",
});

function Field({
  id,
  label,
  hint,
  errors,
  children,
  className = "",
}: {
  id: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-[10px] ${className}`}>
      <label htmlFor={id} className="text-b4 text-navy">
        {label}
        {hint && <span className="ml-2 text-caption text-body">{hint}</span>}
      </label>
      {children}
      {errors?.[0] && (
        <p id={`${id}-error`} className="text-caption text-danger">
          {errors[0]}
        </p>
      )}
    </div>
  );
}

const selectCls = `${field} appearance-none bg-[url(/figma/form-arrow-down.svg)] bg-[length:20px_20px] bg-[position:right_16px_center] bg-no-repeat pr-12`;

export function AddShipmentDialog({
  open,
  onClose,
  onCreated,
  rooms,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (batch: BatchDetail) => void;
  rooms: RoomSummary[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setForm(empty());
      setErrors({});
      setFormError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const set = <K extends keyof ReturnType<typeof empty>>(key: K, value: ReturnType<typeof empty>[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  // Only rooms approved for the chosen category can take the shipment.
  const roomOptions = useMemo(
    () => rooms.filter((r) => !form.category || r.allowedCategories.includes(form.category as Category)),
    [rooms, form.category],
  );
  const setCategory = (category: Category) => {
    setForm((f) => {
      const roomStillAllowed = rooms.some((r) => r.code === f.roomCode && r.allowedCategories.includes(category));
      return { ...f, category, roomCode: roomStillAllowed ? f.roomCode : "" };
    });
    setErrors((e) => ({ ...e, category: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload = {
      category: form.category || undefined,
      product: form.product,
      lotCode: form.lotCode,
      supplier: form.supplier,
      roomCode: form.roomCode,
      location: form.location,
      receivedAt: form.receivedAt,
      quantityKg: form.quantityKg === "" ? undefined : Number(form.quantityKg),
      units: form.units === "" ? undefined : Number(form.units),
      unitLabel: form.unitLabel,
      expiryMode: form.expiryMode,
      expiryDate: form.expiryMode === "date" && form.expiryDate ? form.expiryDate : undefined,
      shelfLifeDays: form.expiryMode === "shelfLife" && form.shelfLifeDays !== "" ? Number(form.shelfLifeDays) : undefined,
    };
    const parsed = shipmentSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const batch = await apiPost<BatchDetail>("/api/batches", parsed.data);
      onCreated(batch);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        setFormError(Object.keys(err.fields).length ? null : err.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inv = (key: string) => ({
    "aria-invalid": !!errors[key]?.length,
    "aria-describedby": errors[key]?.length ? `ship-${key}-error` : undefined,
  });

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="ship-title"
      className="m-auto w-[min(720px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] rounded-[10px] bg-white p-0 text-navy shadow-card backdrop:bg-navy/50 backdrop:backdrop-blur-[2px] open:animate-pop-in"
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-[22px] p-5 md:p-8">
        <div className="flex items-start gap-3">
          <Icon name="stock-box" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 id="ship-title" className="text-b3">
              Add shipment
            </h2>
            <p className="text-caption text-body">Register a batch with its quantities, location and approved shelf life.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`${focus} flex size-9 items-center justify-center rounded-[6px] text-body transition-colors hover:bg-blue-50 hover:text-navy`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="ship-category" label="Category" errors={errors.category}>
            <select
              id="ship-category"
              className={selectCls}
              value={form.category}
              onChange={(e) => setCategory(e.target.value as Category)}
              {...inv("category")}
            >
              <option value="" disabled>
                Select a category
              </option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field id="ship-product" label="Product" errors={errors.product}>
            <input
              id="ship-product"
              className={field}
              placeholder="Frozen beef"
              value={form.product}
              onChange={(e) => set("product", e.target.value)}
              autoComplete="off"
              {...inv("product")}
            />
          </Field>
          <Field id="ship-lotCode" label="Lot" hint="optional" errors={errors.lotCode}>
            <input
              id="ship-lotCode"
              className={`${field} uppercase placeholder:normal-case`}
              placeholder="Generated if empty"
              value={form.lotCode}
              onChange={(e) => set("lotCode", e.target.value)}
              autoComplete="off"
              {...inv("lotCode")}
            />
          </Field>
          <Field id="ship-supplier" label="Supplier" errors={errors.supplier}>
            <input
              id="ship-supplier"
              className={field}
              placeholder="Atlas Foods"
              value={form.supplier}
              onChange={(e) => set("supplier", e.target.value)}
              autoComplete="organization"
              {...inv("supplier")}
            />
          </Field>
          <Field id="ship-receivedAt" label="Receiving date" errors={errors.receivedAt}>
            <input
              id="ship-receivedAt"
              type="date"
              className={field}
              max={today()}
              value={form.receivedAt}
              onChange={(e) => set("receivedAt", e.target.value)}
              {...inv("receivedAt")}
            />
          </Field>
          <div className="grid grid-cols-[1fr_0.85fr_1.3fr] gap-3">
            <Field id="ship-quantityKg" label="Weight" hint="kg" errors={errors.quantityKg} className="col-span-1">
              <input
                id="ship-quantityKg"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                className={field}
                placeholder="1600"
                value={form.quantityKg}
                onChange={(e) => set("quantityKg", e.target.value)}
                {...inv("quantityKg")}
              />
            </Field>
            <Field id="ship-units" label="Units" errors={errors.units}>
              <input
                id="ship-units"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                className={field}
                placeholder="160"
                value={form.units}
                onChange={(e) => set("units", e.target.value)}
                {...inv("units")}
              />
            </Field>
            <Field id="ship-unitLabel" label="Packed in" errors={errors.unitLabel}>
              <select
                id="ship-unitLabel"
                className={`${selectCls} px-3 pr-9 bg-[position:right_10px_center]`}
                value={form.unitLabel}
                onChange={(e) => set("unitLabel", e.target.value as (typeof UNIT_LABELS)[number])}
              >
                {UNIT_LABELS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field id="ship-roomCode" label="Cold room" errors={errors.roomCode}>
            <select
              id="ship-roomCode"
              className={selectCls}
              value={form.roomCode}
              onChange={(e) => set("roomCode", e.target.value)}
              {...inv("roomCode")}
            >
              <option value="" disabled>
                {form.category ? "Select a room" : "Choose a category first"}
              </option>
              {roomOptions.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code} · {r.name} · {formatInt(Math.max(0, r.capacityKg - r.stockKg))} kg free
                </option>
              ))}
            </select>
          </Field>
          <Field id="ship-location" label="Location in room" errors={errors.location}>
            <input
              id="ship-location"
              className={field}
              placeholder="Rack B · Level 2"
              value={form.location}
              onChange={(e) => set("location", e.target.value)}
              autoComplete="off"
              {...inv("location")}
            />
          </Field>
        </div>

        <fieldset className="flex flex-col gap-[10px]">
          <legend className="mb-[10px] text-b4 text-navy">Expiry / Shelf life</legend>
          <div role="radiogroup" className="flex w-fit rounded-[6px] bg-blue-50 p-1">
            {(
              [
                ["date", "Approved expiry date"],
                ["shelfLife", "Approved shelf life"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={form.expiryMode === mode}
                onClick={() => set("expiryMode", mode)}
                className={`${focus} rounded-[4px] px-3 py-2 text-caption transition-colors ${
                  form.expiryMode === mode ? "bg-white text-navy shadow-sm" : "text-body hover:text-navy"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {form.expiryMode === "date" ? (
            <Field id="ship-expiryDate" label="Expiry date" errors={errors.expiryDate} className="sm:w-1/2">
              <input
                id="ship-expiryDate"
                type="date"
                className={field}
                min={form.receivedAt}
                value={form.expiryDate}
                onChange={(e) => set("expiryDate", e.target.value)}
                {...inv("expiryDate")}
              />
            </Field>
          ) : (
            <Field id="ship-shelfLifeDays" label="Shelf life" hint="days from receiving" errors={errors.shelfLifeDays} className="sm:w-1/2">
              <input
                id="ship-shelfLifeDays"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                className={field}
                placeholder="10"
                value={form.shelfLifeDays}
                onChange={(e) => set("shelfLifeDays", e.target.value)}
                {...inv("shelfLifeDays")}
              />
            </Field>
          )}
        </fieldset>

        {formError && (
          <p role="alert" className="rounded-[6px] bg-danger/10 p-3 text-caption text-danger">
            {formError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className={`${focus} rounded-[6px] px-6 py-[14px] text-b4 text-navy transition-colors hover:bg-blue-50`}
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={`${btnPrimary} px-6 py-[14px]`}>
            {submitting && <span className="size-4 animate-spin rounded-full border-2 border-blue-50/40 border-t-blue-50" aria-hidden="true" />}
            {submitting ? "Saving…" : "Register shipment"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
