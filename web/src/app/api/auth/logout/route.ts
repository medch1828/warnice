import { handle, json } from "@/lib/api";
import { clearSessionCookie } from "@/lib/auth";

/** POST /api/auth/logout — end the session. */
export const POST = handle(async () => {
  await clearSessionCookie();
  return json({ ok: true });
});
