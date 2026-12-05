import { handle, json } from "@/lib/api";
import { assessBatches } from "@/lib/risk";

/** GET /api/insights/risk: batches in stock ranked by risk, with explanations. */
export const GET = handle(async () => json(await assessBatches()));
