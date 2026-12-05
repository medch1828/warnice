import { handle, json } from "@/lib/api";
import { getLive } from "@/lib/rooms";

/** GET /api/rooms/:code/live: latest reading and equipment status. */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/rooms/[code]/live">) => {
  const { code } = await ctx.params;
  return json(await getLive(code));
});
