import { db } from "@/lib/db";
import { handle, json, parseBody } from "@/lib/api";
import { guideSchema } from "@/lib/validation";

/** POST /api/guide — subscribe an e-mail address to receive the free guide. */
export const POST = handle(async (request: Request) => {
  const { email, locale } = await parseBody(request, guideSchema);
  const existing = await db.guideSubscriber.findUnique({ where: { email } });
  if (existing) return json({ subscribed: true, alreadySubscribed: true });
  await db.guideSubscriber.create({ data: { email, locale } });
  return json({ subscribed: true, alreadySubscribed: false }, 201);
});
