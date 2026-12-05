import { handle, json } from "@/lib/api";
import { listOpenAlerts } from "@/lib/alerts";

/** GET /api/alerts: open alerts, most severe first. */
export const GET = handle(async () => json(await listOpenAlerts()));
