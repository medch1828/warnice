import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { handle, HttpError, json, parseBody } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";

/** POST /api/auth/register — create an account and sign in. */
export const POST = handle(async (request: Request) => {
  const { name, email, password } = await parseBody(request, registerSchema);
  const exists = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) throw new HttpError(409, "Un compte existe déjà avec cette adresse.", { email: ["Adresse déjà utilisée."] });
  const user = await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12) },
    select: { id: true, name: true, email: true, role: true },
  });
  await setSessionCookie({ userId: user.id, name: user.name, role: "USER" });
  return json({ user }, 201);
});
