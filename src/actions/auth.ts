"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { employees } from "@/db/schema";
import { clearLoginFailures, loginBlocked, noteLoginFailure } from "@/lib/login-limit";
import { requestIp, sameOriginRequest } from "@/lib/request-guard";
import { endSession, startSession } from "@/lib/session";

export type LoginState = { error: "invalid" } | null;

const dummyHash = bcrypt.hashSync("office-crm-not-a-user", 12);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const loginName = String(formData.get("login") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!loginName || !password) return { error: "invalid" };
  if (!(await sameOriginRequest())) return { error: "invalid" };

  const limitKey = `${await requestIp()}:${loginName}`;
  if (loginBlocked(limitKey)) return { error: "invalid" };

  const db = await getDb();
  const [user] = await db
    .select({
      id: employees.id,
      passwordHash: employees.passwordHash,
    })
    .from(employees)
    .where(eq(employees.login, loginName))
    .limit(1);

  const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !matches) {
    noteLoginFailure(limitKey);
    return { error: "invalid" };
  }

  clearLoginFailures(limitKey);
  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
