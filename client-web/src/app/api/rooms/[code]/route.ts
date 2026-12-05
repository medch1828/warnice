import { handle, json } from "@/lib/api";
import { getRoomProfile } from "@/lib/rooms";

/** GET /api/rooms/:code: room profile (dimensions, capacity, equipment, sensors) with live status. */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/rooms/[code]">) => {
  const { code } = await ctx.params;
  return json(await getRoomProfile(code));
});
