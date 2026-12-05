import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** Parse a JSON request body with a Zod schema; throws 400/422 HttpErrors. */
export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError(400, "Corps de requête JSON invalide.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new HttpError(422, "Données invalides.", z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

/** Wrap a route handler so thrown HttpErrors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      unstable_rethrow(error); // let Next.js prerender and redirect signals through
      if (error instanceof HttpError) {
        return json({ error: error.message, fields: error.details }, error.status);
      }
      console.error(error);
      return json({ error: "Erreur interne du serveur." }, 500);
    }
  };
}
