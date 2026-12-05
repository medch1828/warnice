import "server-only";
import { HttpError } from "./api";
import { db } from "./db";

export type LiveSnapshot = {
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
  /** 12 two-hour buckets covering the last 24 h, oldest first (null = no data). */
  history: (number | null)[];
  activeAlert: { id: string; kind: string; message: string; createdAt: string; simulated: boolean } | null;
};

const SIM_INTERVAL_MS = 15_000;
const RETENTION_MS = 48 * 3600_000;

async function findRoom(slug: string) {
  const room = await db.coldRoom.findUnique({ where: { slug } });
  if (!room) throw new HttpError(404, "Chambre froide introuvable.");
  return room;
}

/**
 * Demo sensor feed: when no device has posted for 15 s and no alert is active,
 * add a reading that drifts gently inside the target range. Real devices post to
 * /api/rooms/[slug]/readings instead.
 */
async function simulateDrift(roomId: string, tempMin: number, tempMax: number, humMin: number, humMax: number) {
  const [last, alert] = await Promise.all([
    db.sensorReading.findFirst({ where: { roomId }, orderBy: { recordedAt: "desc" } }),
    db.alert.findFirst({ where: { roomId, resolvedAt: null } }),
  ]);
  if (alert) return;
  if (last && Date.now() - last.recordedAt.getTime() < SIM_INTERVAL_MS) return;

  const mid = (tempMin + tempMax) / 2;
  const prevT = last?.temperature ?? mid;
  const prevH = last?.humidity ?? (humMin + humMax) / 2;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const temperature = round(clamp(prevT + (Math.random() - 0.5) * 0.3, mid - 0.6, mid + 0.4), 1);
  const humidity = Math.round(clamp(prevH + (Math.random() - 0.5) * 2, humMin + 4, humMax - 7));

  await db.$transaction([
    db.sensorReading.create({ data: { roomId, temperature, humidity } }),
    db.sensorReading.deleteMany({ where: { roomId, recordedAt: { lt: new Date(Date.now() - RETENTION_MS) } } }),
  ]);
}

export async function getLiveSnapshot(slug: string): Promise<LiveSnapshot> {
  const room = await findRoom(slug);
  await simulateDrift(room.id, room.tempMin, room.tempMax, room.humidityMin, room.humidityMax);

  const since = new Date(Date.now() - 24 * 3600_000);
  const [readings, alert] = await Promise.all([
    db.sensorReading.findMany({ where: { roomId: room.id, recordedAt: { gte: since } }, orderBy: { recordedAt: "asc" } }),
    db.alert.findFirst({ where: { roomId: room.id, resolvedAt: null }, orderBy: { createdAt: "desc" } }),
  ]);

  const buckets: number[][] = Array.from({ length: 12 }, () => []);
  for (const r of readings) {
    const idx = Math.min(11, Math.floor((r.recordedAt.getTime() - since.getTime()) / (2 * 3600_000)));
    buckets[idx].push(r.temperature);
  }
  // The newest bucket shows the latest value so an alert spike is visible at once.
  const latest = readings.at(-1) ?? null;
  const history = buckets.map((b, i) =>
    i === 11 && latest ? latest.temperature : b.length ? round(b.reduce((a, c) => a + c, 0) / b.length, 1) : null,
  );

  return {
    room: {
      slug: room.slug,
      name: room.name,
      online: room.online,
      tempMin: room.tempMin,
      tempMax: room.tempMax,
      tempAlert: room.tempAlert,
      humidityMin: room.humidityMin,
      humidityMax: room.humidityMax,
      cameraFeeds: room.cameraFeeds,
      doorClosed: room.doorClosed,
      noseStatus: room.noseStatus === "ODOR" ? "ODOR" : "OK",
    },
    latest: latest
      ? { temperature: latest.temperature, humidity: latest.humidity, recordedAt: latest.recordedAt.toISOString() }
      : null,
    history,
    activeAlert: alert
      ? { id: alert.id, kind: alert.kind, message: alert.message, createdAt: alert.createdAt.toISOString(), simulated: alert.simulated }
      : null,
  };
}

/** Record a device reading and raise an alert when it leaves the safe range. */
export async function ingestReading(
  slug: string,
  input: { temperature: number; humidity: number; doorClosed?: boolean; noseStatus?: "OK" | "ODOR" },
) {
  const room = await findRoom(slug);
  await db.sensorReading.create({ data: { roomId: room.id, temperature: input.temperature, humidity: input.humidity } });
  if (input.doorClosed !== undefined || input.noseStatus) {
    await db.coldRoom.update({
      where: { id: room.id },
      data: { doorClosed: input.doorClosed ?? room.doorClosed, noseStatus: input.noseStatus ?? room.noseStatus },
    });
  }
  if (input.temperature > room.tempAlert) {
    const open = await db.alert.findFirst({ where: { roomId: room.id, resolvedAt: null, kind: "TEMPERATURE" } });
    if (!open) {
      await db.alert.create({
        data: { roomId: room.id, kind: "TEMPERATURE", message: `Température ${input.temperature} °C au-dessus du seuil ${room.tempAlert} °C.` },
      });
    }
  }
}

export async function simulateAlert(slug: string) {
  const room = await findRoom(slug);
  const existing = await db.alert.findFirst({ where: { roomId: room.id, resolvedAt: null } });
  if (existing) throw new HttpError(409, "Une alerte est déjà active.");
  const temperature = round(room.tempAlert + 0.8, 1);
  const [, alert] = await db.$transaction([
    db.sensorReading.create({ data: { roomId: room.id, temperature, humidity: 64 } }),
    db.alert.create({
      data: {
        roomId: room.id,
        kind: "TEMPERATURE",
        simulated: true,
        message: `Température ${temperature} °C au-dessus du seuil ${room.tempAlert} °C.`,
      },
    }),
  ]);
  return alert;
}

export async function resolveAlert(slug: string, alertId: string) {
  const room = await findRoom(slug);
  const alert = await db.alert.findFirst({ where: { id: alertId, roomId: room.id } });
  if (!alert) throw new HttpError(404, "Alerte introuvable.");
  if (alert.resolvedAt) throw new HttpError(409, "Alerte déjà résolue.");
  const mid = (room.tempMin + room.tempMax) / 2;
  await db.$transaction([
    db.alert.update({ where: { id: alert.id }, data: { resolvedAt: new Date() } }),
    db.sensorReading.create({ data: { roomId: room.id, temperature: round(mid - 0.1, 1), humidity: 61 } }),
  ]);
}

function round(v: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}
