import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/api";
import { CATEGORY_LABEL, type Category, type RiskLevel } from "@/lib/domain";
import { formatDate, formatTempRange, formatTempSigned, formatPercentRange } from "@/lib/format";
import { ensureFreshReadings } from "@/lib/simulation";

/**
 * Rule-based batch risk analysis. Each batch is scored from the conditions of its room over the
 * last 48 hours (time outside the temperature and humidity targets, door openings, power loss)
 * and from the days left before its approved expiry. Every point of the score comes with a
 * plain-language reason, so the explanation shown on the site is the actual logic.
 */

const WINDOW_MS = 48 * 3_600_000;
const MAX_GAP_MIN = 10; // a reading stands for at most 10 minutes when the next one is missing

type Reading = { recordedAt: Date; temperature: number; humidity: number; doorOpen: boolean; powerOn: boolean };

type Run = { start: Date; end: Date; minutes: number; peak: number; worst: number };

/**
 * Longest run of consecutive readings outside their target (`deviation` > 0). `peak` is the
 * reading value where the deviation was largest.
 */
function longestRun(readings: Reading[], deviation: (r: Reading) => number, value: (r: Reading) => number) {
  let best: Run | null = null;
  let current: Run | null = null;
  let total = 0;
  readings.forEach((r, i) => {
    const next = readings[i + 1];
    const minutes = next
      ? Math.min(MAX_GAP_MIN, (next.recordedAt.getTime() - r.recordedAt.getTime()) / 60_000)
      : 3;
    const d = deviation(r);
    if (d > 0) {
      total += minutes;
      if (!current) current = { start: r.recordedAt, end: r.recordedAt, minutes: 0, peak: value(r), worst: d };
      current.end = r.recordedAt;
      current.minutes += minutes;
      if (d > current.worst) {
        current.worst = d;
        current.peak = value(r);
      }
      if (!best || current.minutes > best.minutes) best = { ...current };
    } else {
      current = null;
    }
  });
  return { longest: best as Run | null, totalMinutes: Math.round(total) };
}

function overlaps(a: Run, b: Run) {
  return a.start <= b.end && b.start <= a.end;
}

export async function assessBatches() {
  const batches = await db.batch.findMany({
    include: { room: true, movements: { select: { quantityKg: true, units: true } } },
    orderBy: { createdAt: "desc" },
  });
  await ensureFreshReadings([...new Set(batches.map((b) => b.roomId))]);

  const since = new Date(Date.now() - WINDOW_MS);
  const readingsByRoom = new Map<string, Reading[]>();
  for (const roomId of new Set(batches.map((b) => b.roomId))) {
    readingsByRoom.set(
      roomId,
      await db.sensorReading.findMany({
        where: { roomId, recordedAt: { gte: since } },
        orderBy: { recordedAt: "asc" },
        select: { recordedAt: true, temperature: true, humidity: true, doorOpen: true, powerOn: true },
      }),
    );
  }

  const now = Date.now();
  const assessed = batches
    .map((batch) => {
      const room = batch.room;
      const remainingKg = batch.receivedKg - batch.movements.reduce((s, m) => s + m.quantityKg, 0);
      const remainingUnits = batch.unitsReceived - batch.movements.reduce((s, m) => s + m.units, 0);
      const all = readingsByRoom.get(batch.roomId) ?? [];
      const readings = all.filter((r) => r.recordedAt >= batch.receivedAt);

      const temp = longestRun(
        readings,
        (r) => Math.max(r.temperature - room.tempMax, room.tempMin - r.temperature),
        (r) => r.temperature,
      );
      const hum = longestRun(
        readings,
        (r) => Math.max(r.humidity - room.humidityMax, room.humidityMin - r.humidity),
        (r) => r.humidity,
      );
      const door = longestRun(readings, (r) => (r.doorOpen ? 1 : 0), () => 0);
      const power = longestRun(readings, (r) => (r.powerOn ? 0 : 1), () => 0);

      const expiry = batch.expiryDate ?? (batch.shelfLifeDays ? new Date(batch.receivedAt.getTime() + batch.shelfLifeDays * 86_400_000) : null);
      const daysToExpiry = expiry ? Math.ceil((expiry.getTime() - now) / 86_400_000) : null;
      const doorOverlap = !!(temp.longest && door.longest && overlaps(temp.longest, door.longest));

      let score = 0;
      const reasons: string[] = [];
      if (temp.totalMinutes >= 15) {
        score += 50;
        reasons.push("Temperature excursion");
      } else if (temp.totalMinutes >= 5) {
        score += 25;
        reasons.push("Temperature excursion");
      }
      if (doorOverlap) score += 10;
      if (power.totalMinutes >= 10) {
        score += 20;
        reasons.push("Power interruption");
      }
      if (hum.totalMinutes >= 30) {
        score += 20;
        reasons.push("Humidity excursion");
      }
      if (daysToExpiry !== null) {
        if (daysToExpiry <= 0) {
          score += 60;
          reasons.push("Expiry reached");
        } else if (daysToExpiry <= 4) {
          score += 25;
          reasons.push("Shelf life approaching");
        } else if (daysToExpiry <= 7) {
          score += 10;
          reasons.push("Shelf life approaching");
        }
      }
      if (remainingKg <= 0) score = 0; // nothing left in storage

      const level: RiskLevel = score >= 50 ? "HIGH" : score >= 20 ? "MEDIUM" : "LOW";
      const status = level === "HIGH" ? "Review now" : level === "MEDIUM" ? reasons[0] : "Conditions stable";

      // "What changed": the facts behind the score.
      const facts: string[] = [];
      if (temp.longest && temp.totalMinutes >= 5) {
        const above = temp.longest.peak > room.tempMax;
        facts.push(
          `Room ${room.code} reached ${formatTempSigned(temp.longest.peak)} and stayed ${above ? "above" : "below"} its ${formatTempRange(room.tempMin, room.tempMax)} target for ${Math.round(temp.longest.minutes)} minutes.`,
        );
        if (doorOverlap && door.longest) {
          facts.push(`A ${Math.round(door.longest.minutes)}-minute door opening overlaps the temperature ${above ? "rise" : "drop"}.`);
        }
      }
      if (hum.longest && hum.totalMinutes >= 30) {
        facts.push(
          `Humidity in ${room.code} reached ${Math.round(hum.longest.peak)}%, outside its ${formatPercentRange(room.humidityMin, room.humidityMax)} target, for ${Math.round(hum.longest.minutes)} minutes.`,
        );
      }
      if (power.totalMinutes >= 10) facts.push(`Power was lost in ${room.code} for ${power.totalMinutes} minutes.`);
      if (expiry && daysToExpiry !== null && daysToExpiry <= 7) {
        facts.push(
          daysToExpiry <= 0
            ? `The approved expiry date (${formatDate(expiry)}) has been reached.`
            : `Approved expiry is ${formatDate(expiry)}, ${daysToExpiry} day${daysToExpiry === 1 ? "" : "s"} away.`,
        );
      }
      if (facts.length === 0) {
        facts.push(`Room ${room.code} stayed within its ${formatTempRange(room.tempMin, room.tempMax)} target over the last 48 hours.`);
      }

      const steps: string[] = [];
      if (temp.totalMinutes >= 5) {
        steps.push(doorOverlap ? "Close the door and check the cooling unit." : "Check the cooling unit and the compressor.");
        steps.push("Review and segregate the affected batch for a quality check.");
        steps.push("Plan dispatch only after quality approval and within its approved shelf life.");
      } else if (power.totalMinutes >= 10) {
        steps.push("Confirm power is stable and the cooling unit restarted.");
        steps.push("Check product core temperature before the next movement.");
        steps.push("Record the outage in the room's issue history.");
      } else if (hum.totalMinutes >= 30) {
        steps.push("Check door seals and the evaporator defrost cycle.");
        steps.push("Inspect the batch for moisture loss or condensation.");
        steps.push("Prioritize this batch in the next dispatch.");
      } else if (daysToExpiry !== null && daysToExpiry <= 7) {
        steps.push(`Plan the next movement before ${expiry ? formatDate(expiry) : "expiry"}.`);
        steps.push("Check the remaining quantity against open orders.");
        steps.push("Move it ahead of newer batches of the same product.");
      } else {
        steps.push("No action needed. Keep monitoring room conditions.");
        steps.push("Dispatch in first-expired, first-out order.");
        steps.push("Review again if an alert is raised for this room.");
      }

      return {
        lotCode: batch.lotCode,
        product: batch.product,
        category: batch.category as Category,
        categoryLabel: CATEGORY_LABEL[batch.category as Category] ?? batch.category,
        roomCode: room.code,
        receivedAt: batch.receivedAt.toISOString(),
        remainingKg,
        remainingUnits,
        unitLabel: batch.unitLabel,
        expiryDate: expiry?.toISOString() ?? null,
        daysToExpiry,
        score,
        level,
        status,
        whatChanged: facts.join(" "),
        recommendations: steps.slice(0, 3),
      };
    })
    .filter((b) => b.remainingKg > 0);

  return assessed.sort((a, b) => b.score - a.score || a.lotCode.localeCompare(b.lotCode));
}
export type BatchRisk = Awaited<ReturnType<typeof assessBatches>>[number];

export async function getBatchRisk(lotCode: string) {
  const risk = (await assessBatches()).find((b) => b.lotCode === lotCode.toUpperCase());
  if (!risk) throw new HttpError(404, `No risk analysis for ${lotCode}: the batch does not exist or has no stock left.`);
  return risk;
}
