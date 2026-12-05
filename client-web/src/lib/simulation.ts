import "server-only";
import { db } from "@/lib/db";

/** Demo rooms report a reading every 3 minutes. */
export const READING_STEP_MS = 3 * 60_000;
const MAX_STEPS = (24 * 60) / 3; // never back-fill more than 24 h at once
const KEEP_MS = 8 * 24 * 3_600_000; // readings older than 8 days are pruned

const running = new Map<string, Promise<void>>();

type RoomRange = { id: string; tempMin: number; tempMax: number; humidityMin: number; humidityMax: number };

/**
 * With DEMO_SIMULATION enabled, generate the readings a sensor would have posted since the last
 * stored one, so the live widgets keep moving. Values drift gently around the middle of each
 * room's target range; equipment stays healthy. Excursions only come from the seed data.
 */
export async function ensureFreshReadings(roomIds?: string[]) {
  if (process.env.DEMO_SIMULATION === "false") return;
  const rooms = await db.coldRoom.findMany({
    where: roomIds ? { id: { in: roomIds } } : undefined,
    select: { id: true, tempMin: true, tempMax: true, humidityMin: true, humidityMax: true },
  });
  await Promise.all(
    rooms.map((room) => {
      const pending = running.get(room.id);
      if (pending) return pending;
      const job = backfill(room).finally(() => running.delete(room.id));
      running.set(room.id, job);
      return job;
    }),
  );
}

async function backfill(room: RoomRange) {
  const now = Date.now();
  const last = await db.sensorReading.findFirst({
    where: { roomId: room.id },
    orderBy: { recordedAt: "desc" },
  });
  const lastAt = last?.recordedAt.getTime() ?? now - MAX_STEPS * READING_STEP_MS;
  const steps = Math.min(Math.floor((now - lastAt) / READING_STEP_MS), MAX_STEPS);
  if (steps < 1) return;

  const tempMid = (room.tempMin + room.tempMax) / 2;
  const humMid = (room.humidityMin + room.humidityMax) / 2;
  const tempSpan = room.tempMax - room.tempMin;
  const humSpan = room.humidityMax - room.humidityMin;
  let temperature = last?.temperature ?? tempMid;
  let humidity = last?.humidity ?? humMid;
  let t = Math.max(lastAt, now - MAX_STEPS * READING_STEP_MS);

  const rows = [];
  for (let i = 0; i < steps; i++) {
    t += READING_STEP_MS;
    temperature += (tempMid - temperature) * 0.2 + (Math.random() - 0.5) * tempSpan * 0.12;
    humidity += (humMid - humidity) * 0.2 + (Math.random() - 0.5) * humSpan * 0.1;
    temperature = clamp(temperature, room.tempMin + tempSpan * 0.1, room.tempMax - tempSpan * 0.1);
    humidity = clamp(humidity, room.humidityMin + humSpan * 0.1, room.humidityMax - humSpan * 0.1);
    rows.push({
      roomId: room.id,
      recordedAt: new Date(t),
      temperature: round1(temperature),
      humidity: Math.round(humidity),
    });
  }
  await db.sensorReading.createMany({ data: rows });
  await db.sensorReading.deleteMany({
    where: { roomId: room.id, recordedAt: { lt: new Date(now - KEEP_MS) } },
  });
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}
