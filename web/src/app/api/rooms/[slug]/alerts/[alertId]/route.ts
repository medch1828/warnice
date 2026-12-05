import { handle, json } from "@/lib/api";
import { resolveAlert } from "@/lib/monitoring";

/** PATCH /api/rooms/:slug/alerts/:alertId — mark an alert as resolved. */
export const PATCH = handle(async (_request: Request, ctx: RouteContext<"/api/rooms/[slug]/alerts/[alertId]">) => {
  const { slug, alertId } = await ctx.params;
  await resolveAlert(slug, alertId);
  return json({ resolved: true });
});
