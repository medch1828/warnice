import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/api";
import { parseList } from "@/lib/json";
import { ensureFreshReadings, READING_STEP_MS } from "@/lib/simulation";
import type { Category, Period } from "@/lib/domain";

/** A room counts as online when its latest reading is at most this old. */
const ONLINE_MS = 10 * 60_000;

async function findRoom(code: string) {
  const room = await db.coldRoom.findUnique({ where: { code: code.toUpperCase() } });
  if (!room) throw new HttpError(404, `Cold room ${code} was not found.`);
  return room;
}

function roomBase(room: Awaited<ReturnType<typeof findRoom>>) {
  return {
    code: room.code,
    name: room.name,
    site: room.site,
    zone: room.zone,
    storageType: room.storageType as "POSITIVE" | "NEGATIVE",
    tempMin: room.tempMin,
    tempMax: room.tempMax,
    humidityMin: room.humidityMin,
    humidityMax: room.humidityMax,
  };
}

/** Rooms for the "Add shipment" form, with free capacity. */
export async function listRooms() {
  const rooms = await db.coldRoom.findMany({
    orderBy: { code: "asc" },
    include: { batches: { select: { receivedKg: true, movements: { select: { quantityKg: true } } } } },
  });
  return rooms.map((room) => {
    const stockKg = room.batches.reduce(
      (sum, b) => sum + b.receivedKg - b.movements.reduce((s, m) => s + m.quantityKg, 0),
      0,
    );
    return {
      ...roomBase(room),
      capacityKg: room.capacityKg,
      stockKg,
      allowedCategories: parseList(room.allowedCategories) as Category[],
    };
  });
}
export type RoomSummary = Awaited<ReturnType<typeof listRooms>>[number];

export async function getRoomProfile(code: string) {
  const room = await findRoom(code);
  const live = await getLive(code);
  return {
    ...roomBase(room),
    lengthM: room.lengthM,
    widthM: room.widthM,
    heightM: room.heightM,
    volumeM3: room.lengthM * room.widthM * room.heightM,
    capacityKg: room.capacityKg,
    coolingSystem: room.coolingSystem,
    compressorRef: room.compressorRef,
    allowedCategories: parseList(room.allowedCategories) as Category[],
    allowedProducts: parseList(room.allowedProducts),
    sensors: parseList(room.sensors),
    live,
  };
}
export type RoomProfile = Awaited<ReturnType<typeof getRoomProfile>>;

/** Latest reading and equipment status. */
export async function getLive(code: string) {
  const room = await findRoom(code);
  await ensureFreshReadings([room.id]);
  const reading = await db.sensorReading.findFirst({
    where: { roomId: room.id },
    orderBy: { recordedAt: "desc" },
  });
  const online = !!reading && Date.now() - reading.recordedAt.getTime() <= ONLINE_MS;
  return {
    ...roomBase(room),
    online,
    reading: reading
      ? {
          recordedAt: reading.recordedAt.toISOString(),
          temperature: reading.temperature,
          humidity: reading.humidity,
          powerOn: reading.powerOn,
          doorOpen: reading.doorOpen,
          coolingOn: reading.coolingOn,
          compressorOn: reading.compressorOn,
        }
      : null,
  };
}
export type RoomLive = Awaited<ReturnType<typeof getLive>>;

const PERIODS: Record<Period, { spanMs: number; bucketMs: number }> = {
  "24h": { spanMs: 24 * 3_600_000, bucketMs: 30 * 60_000 },
  "7d": { spanMs: 7 * 24 * 3_600_000, bucketMs: 3 * 3_600_000 },
};

/** Temperature history, averaged into buckets (48 points for 24 h, 56 for 7 days). */
export async function getHistory(code: string, period: Period) {
  const room = await findRoom(code);
  await ensureFreshReadings([room.id]);
  const { spanMs, bucketMs } = PERIODS[period];
  const to = Date.now();
  const from = to - spanMs;
  const readings = await db.sensorReading.findMany({
    where: { roomId: room.id, recordedAt: { gte: new Date(from) } },
    orderBy: { recordedAt: "asc" },
    select: { recordedAt: true, temperature: true, humidity: true },
  });

  const buckets = new Map<number, { t: number; h: number; n: number }>();
  for (const r of readings) {
    const key = Math.floor((r.recordedAt.getTime() - from) / bucketMs);
    const b = buckets.get(key) ?? { t: 0, h: 0, n: 0 };
    b.t += r.temperature;
    b.h += r.humidity;
    b.n += 1;
    buckets.set(key, b);
  }
  const points = [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([key, b]) => ({
      at: new Date(from + key * bucketMs + bucketMs / 2).toISOString(),
      temperature: Math.round((b.t / b.n) * 10) / 10,
      humidity: Math.round(b.h / b.n),
    }));

  const temps = readings.map((r) => r.temperature);
  return {
    ...roomBase(room),
    period,
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    stepMinutes: READING_STEP_MS / 60_000,
    min: temps.length ? Math.min(...temps) : null,
    max: temps.length ? Math.max(...temps) : null,
    points,
  };
}
export type RoomHistory = Awaited<ReturnType<typeof getHistory>>;
