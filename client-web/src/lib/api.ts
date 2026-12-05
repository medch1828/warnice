import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string[] | undefined>,
  ) {
    super(message);
  }
}

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Parse a JSON request body with a Zod schema; throws 400 or 422 HttpErrors. */
export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError(400, "The request body is not valid JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new HttpError(422, "Some fields need attention.", z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

/** Wrap a route handler so thrown HttpErrors become JSON error responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.message, fields: error.fields }, error.status);
      }
      console.error(error);
      return json({ error: "Something went wrong on our side. Please try again." }, 500);
    }
  };
}

/** Small in-memory rate limiter for the public write routes (one server process). */
const hits = new Map<string, number[]>();
export function rateLimit(request: Request, bucket: string, max: number, windowMs: number) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    throw new HttpError(429, "Too many requests. Please wait a few minutes and try again.");
  }
  recent.push(now);
  hits.set(key, recent);
}
