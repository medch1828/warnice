import { handle, json } from "@/lib/api";
import { getOverview } from "@/lib/overview";

/** GET /api/overview: featured room live values and the number of batches to review. */
export const GET = handle(async () => json(await getOverview()));
