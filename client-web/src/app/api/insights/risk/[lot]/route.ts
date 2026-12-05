import { handle, json } from "@/lib/api";
import { getBatchRisk } from "@/lib/risk";

/** GET /api/insights/risk/:lot: risk level, what changed and recommended next steps. */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/insights/risk/[lot]">) => {
  const { lot } = await ctx.params;
  return json(await getBatchRisk(lot));
});
