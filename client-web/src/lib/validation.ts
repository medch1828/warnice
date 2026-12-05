import { z } from "zod";
import { CATEGORIES, PRODUCT_TYPES, ROOMS_RANGES, UNIT_LABELS } from "@/lib/domain";

const isoDate = z.iso.date({ error: "Enter a valid date." });

export const shipmentSchema = z
  .object({
    category: z.enum(CATEGORIES, { error: "Choose a product category." }),
    product: z.string().trim().min(2, "Enter the product, e.g. Frozen beef.").max(60, "Keep it under 60 characters."),
    lotCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^LOT-[A-Z0-9-]{2,16}$/, "Use the format LOT-M242, or leave empty to generate one.")
      .optional()
      .or(z.literal("")),
    supplier: z.string().trim().min(2, "Enter the supplier name.").max(60, "Keep it under 60 characters."),
    roomCode: z.string().trim().min(1, "Choose a cold room."),
    location: z.string().trim().min(2, "Enter a location, e.g. Rack B · Level 2.").max(60, "Keep it under 60 characters."),
    receivedAt: isoDate,
    quantityKg: z.number({ error: "Enter the weight in kg." }).positive("Weight must be above 0 kg.").max(100_000, "That is more than 100 t."),
    units: z.int({ error: "Enter a whole number of units." }).positive("Enter at least 1 unit.").max(100_000, "Too many units."),
    unitLabel: z.enum(UNIT_LABELS, { error: "Choose a unit." }),
    expiryMode: z.enum(["date", "shelfLife"]),
    expiryDate: isoDate.optional(),
    shelfLifeDays: z.int({ error: "Enter a whole number of days." }).min(1, "At least 1 day.").max(1095, "At most 3 years.").optional(),
  })
  .superRefine((value, ctx) => {
    if (value.expiryMode === "date") {
      if (!value.expiryDate) {
        ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Enter the approved expiry date." });
      } else if (value.expiryDate <= value.receivedAt) {
        ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Expiry must be after the receiving date." });
      }
    } else if (!value.shelfLifeDays) {
      ctx.addIssue({ code: "custom", path: ["shelfLifeDays"], message: "Enter the approved shelf life in days." });
    }
  });
export type ShipmentInput = z.output<typeof shipmentSchema>;

const roomsValues = ROOMS_RANGES.map((r) => r.value) as [string, ...string[]];
const productValues = PRODUCT_TYPES.map((p) => p.value) as [string, ...string[]];

export const demoRequestSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(80, "Keep it under 80 characters."),
  company: z.string().trim().min(2, "Enter your company name.").max(100, "Keep it under 100 characters."),
  email: z.email({ error: "Enter a valid work email." }).trim().toLowerCase().max(160),
  roomsRange: z.enum(roomsValues, { error: "Select a range." }),
  productTypes: z.array(z.enum(productValues)).min(1, "Select at least one product type.").max(productValues.length),
  // Honeypot: hidden from people, filled in by most bots.
  website: z.string().max(0).optional(),
});
export type DemoRequestInput = z.output<typeof demoRequestSchema>;
