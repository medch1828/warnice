import { handle, json } from "@/lib/api";
import { simulateAlert } from "@/lib/monitoring";

/** POST /api/rooms/:slug/alerts — "Simuler une alerte": raise a demo temperature alert. */
export const POST = handle(async (_request: Request, ctx: RouteContext<"/api/rooms/[slug]/alerts">) => {
  const { slug } = await ctx.params;
  const alert = await simulateAlert(slug);
  return json({ alert }, 201);
});
