import { handle, json } from "@/lib/api";
import { getLiveSnapshot } from "@/lib/monitoring";

/** GET /api/rooms/:slug/live — latest readings, 24 h history and active alert. */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/rooms/[slug]/live">) => {
  const { slug } = await ctx.params;
  return json(await getLiveSnapshot(slug));
});
