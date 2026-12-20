import "server-only";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { randomBytes } from "node:crypto";

import { getDb } from "@/db";
import { employees, sessions, type Role } from "@/db/schema";
import { requestIsHttps } from "@/lib/request-guard";

const COOKIE = "office_session";
const WEEK_SECONDS = 60 * 60 * 24 * 7;

export type CurrentUser = {
  id: string;
  fullName: string;
  jobTitle: string;
  login: string;
  role: Role;
  deskId: string | null;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  await connection();
  const jar = await cookies();
  const sessionId = jar.get(COOKIE)?.value;
  if (!sessionId) return null;

  const db = await getDb();
  const [row] = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: employees.id,
      fullName: employees.fullName,
      jobTitle: employees.jobTitle,
      login: employees.login,
      role: employees.role,
      deskId: employees.deskId,
    })
    .from(sessions)
    .innerJoin(employees, eq(sessions.employeeId, employees.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (!row || row.expiresAt <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    return null;
  }

  return {
    id: row.id,
    fullName: row.fullName,
    jobTitle: row.jobTitle,
    login: row.login,
    role: row.role,
    deskId: row.deskId,
  };
}

export async function revokeEmployeeSessions(employeeId: string) {
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.employeeId, employeeId));
}

export async function startSession(employeeId: string) {
  const db = await getDb();
  const id = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + WEEK_SECONDS * 1000;

  await db.delete(sessions).where(eq(sessions.employeeId, employeeId));
  await db.insert(sessions).values({ id, employeeId, expiresAt });

  const jar = await cookies();
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" || (await requestIsHttps()),
    path: "/",
    maxAge: WEEK_SECONDS,
  });
}

export async function endSession() {
  const jar = await cookies();
  const sessionId = jar.get(COOKIE)?.value;
  if (sessionId) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  }
  jar.delete(COOKIE);
}
