import "server-only";
import { getLive } from "@/lib/rooms";
import { assessBatches } from "@/lib/risk";

/** The cold room featured in the hero, room profile and monitoring sections. */
export const FEATURED_ROOM = "CR-002";

/** Hero card: featured room live values and how many batches need a review. */
export async function getOverview() {
  const [room, risks] = await Promise.all([getLive(FEATURED_ROOM), assessBatches()]);
  const toReview = risks.filter((r) => r.level !== "LOW");
  return {
    room,
    batchesToReview: toReview.length,
    topRisk: toReview[0] ? { lotCode: toReview[0].lotCode, product: toReview[0].product, level: toReview[0].level } : null,
  };
}
export type Overview = Awaited<ReturnType<typeof getOverview>>;
