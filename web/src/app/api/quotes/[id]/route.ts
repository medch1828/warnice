import { db } from "@/lib/db";
import { handle, HttpError, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { quoteStatusSchema } from "@/lib/validation";

/** PATCH /api/quotes/:id — update a request's status (admin only). */
export const PATCH = handle(async (request: Request, ctx: RouteContext<"/api/quotes/[id]">) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const { status } = await parseBody(request, quoteStatusSchema);
  const existing = await db.quoteRequest.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Demande introuvable.");
  const quote = await db.quoteRequest.update({ where: { id }, data: { status } });
  return json({ quote });
});
