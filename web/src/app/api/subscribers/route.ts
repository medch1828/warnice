import { db } from "@/lib/db";
import { handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

/** GET /api/subscribers — guide subscribers (admin only). */
export const GET = handle(async () => {
  await requireAdmin();
  const subscribers = await db.guideSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  return json({ subscribers });
});
