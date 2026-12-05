import { handle, json, HttpError } from "@/lib/api";
import { getContactChannels, getEquipment, getGallery, getPlans, getServiceSteps } from "@/lib/content";
import { localeQuery } from "@/lib/validation";

/** GET /api/content?locale=fr — every content collection shown on the landing page. */
export const GET = handle(async (request: Request) => {
  const parsed = localeQuery.safeParse({ locale: new URL(request.url).searchParams.get("locale") ?? undefined });
  if (!parsed.success) throw new HttpError(400, "Langue non prise en charge.");
  const { locale } = parsed.data;
  const [gallery, equipment, steps, plans, channels] = await Promise.all([
    getGallery(locale),
    getEquipment(locale),
    getServiceSteps(locale),
    getPlans(locale),
    getContactChannels(),
  ]);
  return json({ gallery, equipment, steps, plans, channels });
});
