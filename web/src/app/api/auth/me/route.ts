import { handle, json } from "@/lib/api";
import { getSession } from "@/lib/auth";

/** GET /api/auth/me — the signed-in user, or null. */
export const GET = handle(async () => {
  const session = await getSession();
  return json({ user: session ? { id: session.userId, name: session.name, role: session.role } : null });
});
