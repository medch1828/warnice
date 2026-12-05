import { handle, json, parseBody, rateLimit } from "@/lib/api";
import { createDemoRequest } from "@/lib/demo-requests";
import { demoRequestSchema } from "@/lib/validation";

/** POST /api/demo-requests: store a demo request from the contact form. */
export const POST = handle(async (request: Request) => {
  rateLimit(request, "demo", 5, 10 * 60_000);
  const input = await parseBody(request, demoRequestSchema);
  return json(await createDemoRequest(input), 201);
});
