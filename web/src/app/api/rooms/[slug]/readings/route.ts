import { timingSafeEqual } from "node:crypto";
import { handle, HttpError, json, parseBody } from "@/lib/api";
import { ingestReading } from "@/lib/monitoring";
import { readingSchema } from "@/lib/validation";

function validKey(given: string | null) {
  const expected = process.env.SENSOR_API_KEY;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** POST /api/rooms/:slug/readings — sensor gateway ingest, authenticated with the x-sensor-key header. */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/rooms/[slug]/readings">) => {
  if (!validKey(request.headers.get("x-sensor-key"))) throw new HttpError(401, "Clé capteur invalide.");
  const { slug } = await ctx.params;
  const reading = await parseBody(request, readingSchema);
  await ingestReading(slug, reading);
  return json({ stored: true }, 201);
});
