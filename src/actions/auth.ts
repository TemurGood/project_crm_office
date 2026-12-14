"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { employees } from "@/db/schema";
import { endSession, startSession } from "@/lib/session";

export type LoginState = { error: "invalid" } | null;

const dummyHash = bcrypt.hashSync("office-crm-not-a-user", 12);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const loginName = String(formData.get("login") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!loginName || !password) return { error: "invalid" };

  const db = await getDb();
  const user = db
    .select({
      id: employees.id,
      passwordHash: employees.passwordHash,
    })
    .from(employees)
    .where(eq(employees.login, loginName))
    .get();

  const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !matches) return { error: "invalid" };

  await startSession(user.id);
  redirect("/employees");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
