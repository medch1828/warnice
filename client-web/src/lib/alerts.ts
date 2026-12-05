import "server-only";
import { db } from "@/lib/db";

const CATEGORY_LABEL: Record<string, string> = {
  ROOM_CONDITIONS: "Room conditions",
  EQUIPMENT: "Equipment",
  STOCK: "Stock",
};

/** Open alerts, most severe first, then newest. */
export async function listOpenAlerts() {
  const alerts = await db.alert.findMany({
    where: { resolvedAt: null },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 } as Record<string, number>;
  return alerts
    .sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3) || b.createdAt.getTime() - a.createdAt.getTime())
    .map((a) => ({
      id: a.id,
      type: a.type,
      severity: a.severity as "CRITICAL" | "WARNING" | "INFO",
      title: a.title,
      context: a.context,
      message: a.message,
      category: a.category,
      categoryLabel: CATEGORY_LABEL[a.category] ?? a.category,
      createdAt: a.createdAt.toISOString(),
    }));
}
export type AlertItem = Awaited<ReturnType<typeof listOpenAlerts>>[number];
