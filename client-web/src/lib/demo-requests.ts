import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/api";
import type { DemoRequestInput } from "@/lib/validation";

export async function createDemoRequest(input: DemoRequestInput) {
  if (input.website) {
    // Honeypot filled: answer like a success so bots learn nothing, store nothing.
    return { id: "ignored" };
  }
  const recent = await db.demoRequest.findFirst({
    where: { email: input.email, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } },
  });
  if (recent) {
    throw new HttpError(409, "We already received a request from this email a few minutes ago. We'll be in touch soon.");
  }
  const request = await db.demoRequest.create({
    data: {
      fullName: input.fullName,
      company: input.company,
      email: input.email,
      roomsRange: input.roomsRange,
      productTypes: JSON.stringify(input.productTypes),
    },
  });
  return { id: request.id };
}
