import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/api";
import { parseList } from "@/lib/json";
import { assessBatches } from "@/lib/risk";
import { CATEGORY_LABEL, type Category } from "@/lib/domain";
import type { ShipmentInput } from "@/lib/validation";

const LOT_PREFIX: Record<Category, string> = { MEAT: "M", FRUIT: "F", VEGETABLE: "V" };

function expiryOf(b: { expiryDate: Date | null; shelfLifeDays: number | null; receivedAt: Date }) {
  if (b.expiryDate) return b.expiryDate;
  if (b.shelfLifeDays) return new Date(b.receivedAt.getTime() + b.shelfLifeDays * 86_400_000);
  return null;
}

/** Stock register rows, newest shipment first. */
export async function listBatches(category?: Category) {
  const [batches, risks] = await Promise.all([
    db.batch.findMany({
      where: category ? { category } : undefined,
      orderBy: { createdAt: "desc" },
      include: { supplier: true, room: { select: { code: true } }, movements: true },
    }),
    assessBatches(),
  ]);
  const levelByLot = new Map(risks.map((r) => [r.lotCode, r.level]));

  return batches.map((b) => {
    const usedKg = b.movements.reduce((s, m) => s + m.quantityKg, 0);
    const usedUnits = b.movements.reduce((s, m) => s + m.units, 0);
    const expiry = expiryOf(b);
    let expiryNote = b.expiryApproved ? "Approved expiry" : "Estimated expiry";
    if (!b.expiryDate && b.shelfLifeDays) expiryNote = `Shelf life · ${b.shelfLifeDays} days`;
    if (levelByLot.get(b.lotCode) === "HIGH") expiryNote = "Review conditions";
    return {
      lotCode: b.lotCode,
      category: b.category as Category,
      categoryLabel: CATEGORY_LABEL[b.category as Category] ?? b.category,
      product: b.product,
      supplier: b.supplier.name,
      receivedAt: b.receivedAt.toISOString(),
      remainingKg: b.receivedKg - usedKg,
      remainingUnits: b.unitsReceived - usedUnits,
      unitLabel: b.unitLabel,
      roomCode: b.room.code,
      location: b.location,
      expiryDate: expiry?.toISOString() ?? null,
      expiryNote,
    };
  });
}
export type BatchRow = Awaited<ReturnType<typeof listBatches>>[number];

/** Traceability for one batch: where it is and every movement since it arrived. */
export async function getBatch(lotCode: string) {
  const b = await db.batch.findUnique({
    where: { lotCode: lotCode.toUpperCase() },
    include: { supplier: true, room: { select: { code: true } }, movements: { orderBy: { at: "asc" } } },
  });
  if (!b) throw new HttpError(404, `Batch ${lotCode} was not found.`);

  const sum = (type: string) => {
    const list = b.movements.filter((m) => m.type === type);
    return { kg: list.reduce((s, m) => s + m.quantityKg, 0), units: list.reduce((s, m) => s + m.units, 0) };
  };
  const dispatched = sum("DISPATCHED");
  const sold = sum("SOLD");
  const discarded = sum("DISCARDED");
  const remaining = {
    kg: b.receivedKg - dispatched.kg - sold.kg - discarded.kg,
    units: b.unitsReceived - dispatched.units - sold.units - discarded.units,
  };
  const expiry = expiryOf(b);

  return {
    lotCode: b.lotCode,
    category: b.category as Category,
    product: b.product,
    supplier: b.supplier.name,
    receivedAt: b.receivedAt.toISOString(),
    received: { kg: b.receivedKg, units: b.unitsReceived },
    unitLabel: b.unitLabel,
    roomCode: b.room.code,
    location: b.location,
    expiryDate: expiry?.toISOString() ?? null,
    expiryApproved: b.expiryApproved,
    shelfLifeDays: b.shelfLifeDays,
    totals: { remaining, dispatched, sold, discarded },
    movements: b.movements.map((m) => ({
      type: m.type,
      kg: m.quantityKg,
      units: m.units,
      note: m.note,
      at: m.at.toISOString(),
    })),
  };
}
export type BatchDetail = Awaited<ReturnType<typeof getBatch>>;

async function nextLotCode(category: Category) {
  const prefix = `LOT-${LOT_PREFIX[category]}`;
  const lots = await db.batch.findMany({ where: { lotCode: { startsWith: prefix } }, select: { lotCode: true } });
  const max = lots.reduce((m, { lotCode }) => {
    const n = Number(lotCode.slice(prefix.length));
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

/** Register a new shipment as a batch, after checking the room accepts it. */
export async function createBatch(input: ShipmentInput) {
  const room = await db.coldRoom.findUnique({
    where: { code: input.roomCode.toUpperCase() },
    include: { batches: { select: { receivedKg: true, movements: { select: { quantityKg: true } } } } },
  });
  if (!room) throw new HttpError(422, "Some fields need attention.", { roomCode: ["This cold room does not exist."] });

  const allowed = parseList(room.allowedCategories);
  if (!allowed.includes(input.category)) {
    const names = allowed.map((c) => CATEGORY_LABEL[c as Category] ?? c).join(", ");
    throw new HttpError(422, "Some fields need attention.", {
      roomCode: [`${room.code} only stores ${names}. Choose a room approved for ${CATEGORY_LABEL[input.category]}.`],
    });
  }

  const stockKg = room.batches.reduce(
    (s, b) => s + b.receivedKg - b.movements.reduce((t, m) => t + m.quantityKg, 0),
    0,
  );
  const free = room.capacityKg - stockKg;
  if (input.quantityKg > free) {
    throw new HttpError(422, "Some fields need attention.", {
      quantityKg: [`${room.code} has ${Math.max(0, Math.floor(free)).toLocaleString("en-US")} kg of free capacity.`],
    });
  }

  const receivedAt = new Date(`${input.receivedAt}T08:00:00Z`);
  if (receivedAt.getTime() > Date.now() + 86_400_000) {
    throw new HttpError(422, "Some fields need attention.", { receivedAt: ["The receiving date cannot be in the future."] });
  }

  const lotCode = input.lotCode || (await nextLotCode(input.category));
  if (await db.batch.findUnique({ where: { lotCode } })) {
    throw new HttpError(409, "Some fields need attention.", { lotCode: [`${lotCode} is already registered.`] });
  }

  const supplier = await db.supplier.upsert({
    where: { name: input.supplier },
    create: { name: input.supplier },
    update: {},
  });

  await db.batch.create({
    data: {
      lotCode,
      category: input.category,
      product: input.product,
      supplierId: supplier.id,
      roomId: room.id,
      location: input.location,
      receivedAt,
      receivedKg: input.quantityKg,
      unitsReceived: input.units,
      unitLabel: input.unitLabel,
      expiryDate: input.expiryMode === "date" && input.expiryDate ? new Date(`${input.expiryDate}T23:59:00Z`) : null,
      expiryApproved: input.expiryMode === "date",
      shelfLifeDays: input.expiryMode === "shelfLife" ? input.shelfLifeDays : null,
    },
  });
  return getBatch(lotCode);
}
