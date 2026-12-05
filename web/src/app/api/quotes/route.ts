import { db } from "@/lib/db";
import { handle, json, parseBody } from "@/lib/api";
import { getSession, requireAdmin } from "@/lib/auth";
import { quoteSchema } from "@/lib/validation";

/** POST /api/quotes — quote, audit, visit or installation request from the contact form. */
export const POST = handle(async (request: Request) => {
  const data = await parseBody(request, quoteSchema);
  const session = await getSession();
  const quote = await db.quoteRequest.create({
    data: { ...data, userId: session?.userId ?? null },
    select: { id: true, kind: true, createdAt: true },
  });
  return json({ quote }, 201);
});

/** GET /api/quotes — all requests, newest first (admin only). */
export const GET = handle(async () => {
  await requireAdmin();
  const quotes = await db.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return json({ quotes });
});
