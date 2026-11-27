import { json, readJson } from "../shared/http.js";
import type { User } from "../shared/types.js";

export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  const username = body?.username;
  const password = body?.password;
  if (typeof username !== "string" || typeof password !== "string") {
    return json({ ok: false, error: "Username and password are required." });
  }

  const adminUser = process.env.ADMIN_USERNAME ?? "admin";
  const adminPass = process.env.ADMIN_PASSWORD ?? "admin";
  if (username !== adminUser || password !== adminPass) {
    return json({ ok: false, error: "Invalid admin credentials." }, 401);
  }

  const user: User = { username: adminUser, role: "admin" };
  return json({ ok: true, data: user });
}
