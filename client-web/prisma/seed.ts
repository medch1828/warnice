import "dotenv/config";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../src/generated/prisma/client";
import { formatDate } from "../src/lib/format";

/**
 * Demo data matching the Figma page "site web for clients". Dates are relative to the moment
 * the seed runs, so the story stays the same whenever you reset: CR-001 had an 18-minute
 * temperature excursion with an overlapping door opening half an hour ago, CR-003 had a
 * humidity dip this morning, and CR-002 (the featured freezer) is stable around −18 °C.
 *
 * Re-seeding replaces rooms, readings, stock and alerts. Demo requests are kept.
 */

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./dev.db" }),
});

const STEP = 3 * 60_000;
const DAY = 86_400_000;
const now = Math.floor(Date.now() / STEP) * STEP;

/** Midday (UTC) `offset` days from today: a stable time for calendar dates. */
function day(offset: number, hour = 12) {
  const d = new Date(now);
  d.setUTCHours(hour, 0, 0, 0);
  return new Date(d.getTime() + offset * DAY);
}

/** Smooth, repeatable noise so the charts look like real sensor data. */
function wave(i: number, seed: number) {
  return Math.sin(i / 9 + seed) * 0.5 + Math.sin(i / 3.7 + seed * 2) * 0.3 + Math.sin(i / 1.3 + seed * 5) * 0.2;
}

type Row = {
  roomId: string;
  recordedAt: Date;
  temperature: number;
  humidity: number;
  doorOpen?: boolean;
};

const round1 = (v: number) => Math.round(v * 10) / 10;

async function main() {
  await prisma.alert.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.sensorReading.deleteMany();
  await prisma.coldRoom.deleteMany();

  const sensors = JSON.stringify(["Temperature", "Humidity", "Door", "Power"]);
  const cr1 = await prisma.coldRoom.create({
    data: {
      code: "CR-001",
      name: "Fresh produce room",
      site: "North warehouse",
      zone: "Zone A",
      storageType: "POSITIVE",
      lengthM: 10,
      widthM: 6,
      heightM: 3,
      capacityKg: 9_000,
      coolingSystem: "Direct expansion (DX)",
      compressorRef: "CMP-01",
      tempMin: 0,
      tempMax: 4,
      humidityMin: 85,
      humidityMax: 95,
      allowedCategories: JSON.stringify(["FRUIT", "VEGETABLE"]),
      allowedProducts: JSON.stringify(["Fruits", "Vegetables"]),
      sensors,
    },
  });
  const cr2 = await prisma.coldRoom.create({
    data: {
      code: "CR-002",
      name: "North cold room",
      site: "North warehouse",
      zone: "Zone B",
      storageType: "NEGATIVE",
      lengthM: 8,
      widthM: 6,
      heightM: 3,
      capacityKg: 12_000,
      coolingSystem: "Direct expansion (DX)",
      compressorRef: "CMP-02",
      tempMin: -20,
      tempMax: -16,
      humidityMin: 55,
      humidityMax: 70,
      allowedCategories: JSON.stringify(["MEAT"]),
      allowedProducts: JSON.stringify(["Meat", "Frozen beef"]),
      sensors,
    },
  });
  const cr3 = await prisma.coldRoom.create({
    data: {
      code: "CR-003",
      name: "Vegetable room",
      site: "South warehouse",
      zone: "Zone C",
      storageType: "POSITIVE",
      lengthM: 8,
      widthM: 5,
      heightM: 3,
      capacityKg: 8_000,
      coolingSystem: "Glycol chiller",
      compressorRef: "CMP-03",
      tempMin: 0,
      tempMax: 4,
      humidityMin: 88,
      humidityMax: 95,
      allowedCategories: JSON.stringify(["VEGETABLE", "FRUIT"]),
      allowedProducts: JSON.stringify(["Vegetables", "Fruits"]),
      sensors,
    },
  });

  // ---------- Readings: 7 days, one every 3 minutes ----------
  const count = (7 * DAY) / STEP;
  const rows: Row[] = [];

  // CR-001: 18-minute excursion to +8.2 °C, 33 to 15 minutes ago, with a 12-minute door opening
  // starting 3 minutes earlier.
  const excursion = [4.6, 6.1, 7.4, 8.2, 7.0, 5.3];
  const recovery = [3.8, 3.4, 3.1];
  const excStartIdx = 11; // readings counted back from now: index 11 = 33 minutes ago
  for (let k = count; k >= 0; k--) {
    const i = count - k;
    const at = new Date(now - k * STEP);
    let temperature = round1(2.4 + wave(i, 1) * 0.9);
    const doorOpen = k <= excStartIdx + 1 && k >= excStartIdx - 2;
    const e = excStartIdx - k;
    if (e >= 0 && e < excursion.length) temperature = excursion[e];
    else if (e >= excursion.length && e < excursion.length + recovery.length) temperature = recovery[e - excursion.length];
    rows.push({ roomId: cr1.id, recordedAt: at, temperature, humidity: Math.round(90 + wave(i, 4) * 2.5), doorOpen });
  }

  // CR-002: stable around −18 °C, latest reading −18.1 °C and 61 %.
  for (let k = count; k >= 0; k--) {
    const i = count - k;
    const temperature = k === 0 ? -18.1 : round1(-18.05 + wave(i, 2) * 0.35);
    const humidity = k === 0 ? 61 : Math.round(61 + wave(i, 7) * 3);
    rows.push({ roomId: cr2.id, recordedAt: new Date(now - k * STEP), temperature, humidity });
  }

  // CR-003: humidity dip to 80-83 % for 45 minutes, 6 hours ago.
  const dipStart = (6 * 3_600_000) / STEP;
  for (let k = count; k >= 0; k--) {
    const i = count - k;
    const inDip = k <= dipStart && k > dipStart - 15;
    const humidity = inDip ? 80 + ((dipStart - k) % 4) : Math.round(91.5 + wave(i, 9) * 2);
    rows.push({ roomId: cr3.id, recordedAt: new Date(now - k * STEP), temperature: round1(2 + wave(i, 3) * 0.8), humidity });
  }

  for (let i = 0; i < rows.length; i += 1_000) {
    await prisma.sensorReading.createMany({ data: rows.slice(i, i + 1_000) });
  }

  // ---------- Suppliers, batches and movements ----------
  const [atlas, green, harvest] = await Promise.all(
    ["Atlas Foods", "Green Valley", "Harvest Co."].map((name) => prisma.supplier.create({ data: { name } })),
  );

  // Created oldest-first so the register (newest first) lists LOT-M241, LOT-F118, LOT-V086.
  const base = now - 10 * 60_000;
  await prisma.batch.create({
    data: {
      lotCode: "LOT-V086",
      category: "VEGETABLE",
      product: "Carrots",
      supplierId: harvest.id,
      roomId: cr3.id,
      location: "Rack C · Level 2",
      receivedAt: day(-1, 8),
      receivedKg: 680,
      unitsReceived: 68,
      unitLabel: "crates",
      expiryDate: day(6),
      expiryApproved: true,
      createdAt: new Date(base),
    },
  });
  const strawberries = await prisma.batch.create({
    data: {
      lotCode: "LOT-F118",
      category: "FRUIT",
      product: "Strawberries",
      supplierId: green.id,
      roomId: cr1.id,
      location: "Rack A · Level 1",
      receivedAt: day(-3, 8),
      receivedKg: 400,
      unitsReceived: 40,
      unitLabel: "crates",
      expiryDate: day(4),
      expiryApproved: true,
      createdAt: new Date(base + 1_000),
    },
  });
  await prisma.batch.create({
    data: {
      lotCode: "LOT-M241",
      category: "MEAT",
      product: "Frozen beef",
      supplierId: atlas.id,
      roomId: cr2.id,
      location: "Rack B · Level 2",
      receivedAt: day(-2, 8),
      receivedKg: 1_600,
      unitsReceived: 160,
      unitLabel: "cartons",
      expiryDate: day(47),
      expiryApproved: true,
      createdAt: new Date(base + 2_000),
      movements: {
        create: [
          { type: "DISPATCHED", quantityKg: 200, units: 20, note: "Order #4471 · Oran", at: day(-1, 9) },
          { type: "SOLD", quantityKg: 150, units: 15, note: "Counter sale", at: day(-1, 15) },
          { type: "DISCARDED", quantityKg: 50, units: 5, note: "Damaged packaging", at: day(-1, 17) },
        ],
      },
    },
  });

  // ---------- Alerts ----------
  const excStart = now - excStartIdx * STEP;
  await prisma.alert.createMany({
    data: [
      {
        roomId: cr1.id,
        type: "HIGH_TEMPERATURE",
        category: "ROOM_CONDITIONS",
        severity: "CRITICAL",
        title: "High temperature",
        context: "CR-001 · +8.2 °C · Target 0–4 °C",
        message: "Temperature has been above the target range for 18 minutes. Review affected stock.",
        createdAt: new Date(excStart + 18 * 60_000),
      },
      {
        roomId: cr1.id,
        type: "DOOR_OPEN",
        category: "EQUIPMENT",
        severity: "WARNING",
        title: "Door left open",
        context: "CR-001 · Open for 12 minutes",
        message: "Check the door and confirm it is fully closed.",
        createdAt: new Date(excStart + 12 * 60_000),
      },
      {
        roomId: cr1.id,
        batchId: strawberries.id,
        type: "SHELF_LIFE",
        category: "STOCK",
        severity: "WARNING",
        title: "Shelf life approaching",
        context: "LOT-F118 · Strawberries · 400 kg",
        message: `Approved expiry: ${formatDate(day(4))}. Review stock and plan the next movement.`,
        createdAt: new Date(now - 95 * 60_000),
      },
    ],
  });

  console.log(`Seeded 3 rooms, ${rows.length} readings, 3 batches and 3 alerts.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
