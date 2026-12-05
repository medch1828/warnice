import { db } from "@/lib/db";
import { handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

/** GET /api/alerts — recent alerts across rooms (admin only). */
export const GET = handle(async () => {
  await requireAdmin();
  const alerts = await db.alert.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { room: { select: { name: true, slug: true } } },
  });
  return json({ alerts });
});
