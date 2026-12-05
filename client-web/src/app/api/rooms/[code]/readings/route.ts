import { HttpError, handle, json } from "@/lib/api";
import { getHistory } from "@/lib/rooms";
import type { Period } from "@/lib/domain";

/** GET /api/rooms/:code/readings?period=24h|7d: temperature and humidity history. */
export const GET = handle(async (request: Request, ctx: RouteContext<"/api/rooms/[code]/readings">) => {
  const { code } = await ctx.params;
  const period = new URL(request.url).searchParams.get("period") ?? "24h";
  if (period !== "24h" && period !== "7d") throw new HttpError(400, "period must be 24h or 7d.");
  return json(await getHistory(code, period as Period));
});
