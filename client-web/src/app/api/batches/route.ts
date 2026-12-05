import { HttpError, handle, json, parseBody, rateLimit } from "@/lib/api";
import { CATEGORIES, type Category } from "@/lib/domain";
import { createBatch, listBatches } from "@/lib/stock";
import { shipmentSchema } from "@/lib/validation";

/** GET /api/batches?category=MEAT|FRUIT|VEGETABLE: stock register. */
export const GET = handle(async (request: Request) => {
  const category = new URL(request.url).searchParams.get("category");
  if (category && !CATEGORIES.includes(category as Category)) {
    throw new HttpError(400, `category must be one of ${CATEGORIES.join(", ")}.`);
  }
  return json(await listBatches((category as Category) || undefined));
});

/** POST /api/batches: register a shipment. */
export const POST = handle(async (request: Request) => {
  rateLimit(request, "shipments", 10, 10 * 60_000);
  const input = await parseBody(request, shipmentSchema);
  return json(await createBatch(input), 201);
});
