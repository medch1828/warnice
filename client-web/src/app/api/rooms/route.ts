import { handle, json } from "@/lib/api";
import { listRooms } from "@/lib/rooms";

/** GET /api/rooms: every cold room with allowed categories and free capacity. */
export const GET = handle(async () => json(await listRooms()));
