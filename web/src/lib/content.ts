import "server-only";
import { connection } from "next/server";
import { db } from "./db";
import type { Locale } from "./i18n";

export type PlanView = {
  slug: string;
  name: string;
  badge: string;
  priceDa: number;
  period: string;
  description: string;
  features: string[];
  cta: string;
  featured: boolean;
};

export async function getGallery(locale: Locale) {
  await connection();
  return db.galleryItem.findMany({ where: { locale }, orderBy: { order: "asc" } });
}

export async function getEquipment(locale: Locale) {
  await connection();
  return db.equipment.findMany({ where: { locale }, orderBy: { order: "asc" } });
}

export async function getServiceSteps(locale: Locale) {
  await connection();
  return db.serviceStep.findMany({ where: { locale }, orderBy: { order: "asc" } });
}

export async function getPlans(locale: Locale): Promise<PlanView[]> {
  await connection();
  const rows = await db.plan.findMany({ where: { locale }, orderBy: { order: "asc" } });
  return rows.map((p) => ({
    slug: p.slug,
    name: p.name,
    badge: p.badge,
    priceDa: p.priceDa,
    period: p.period,
    description: p.description,
    features: safeList(p.features),
    cta: p.cta,
    featured: p.featured,
  }));
}

export async function getContactChannels() {
  await connection();
  return db.contactChannel.findMany({ orderBy: { order: "asc" } });
}

function safeList(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
