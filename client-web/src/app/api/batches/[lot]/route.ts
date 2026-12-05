import { handle, json } from "@/lib/api";
import { getBatch } from "@/lib/stock";

/** GET /api/batches/:lot: batch traceability and movements. */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/batches/[lot]">) => {
  const { lot } = await ctx.params;
  return json(await getBatch(lot));
});
