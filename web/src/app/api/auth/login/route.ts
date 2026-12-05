import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { handle, HttpError, json, parseBody } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

// Compared against when the e-mail is unknown, so both paths take the same time.
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser", 12);

/** POST /api/auth/login — sign in with e-mail and password. */
export const POST = handle(async (request: Request) => {
  const { email, password } = await parseBody(request, loginSchema);
  const user = await db.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "E-mail ou mot de passe incorrect.");
  const role = user.role === "ADMIN" ? "ADMIN" : "USER";
  await setSessionCookie({ userId: user.id, name: user.name, role });
  return json({ user: { id: user.id, name: user.name, email: user.email, role } });
});
