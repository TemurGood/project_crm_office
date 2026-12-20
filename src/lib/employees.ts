import "server-only";

import bcrypt from "bcryptjs";
import { and, eq, ne, sql } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { attendance, desks, employees, sessions, type Role } from "@/db/schema";
import { isLateArrival, workDate } from "@/lib/day";
import type { DeskChoice, PublicEmployee } from "@/lib/public-types";

export type { DeskChoice, PublicEmployee } from "@/lib/public-types";

export type EmployeeError = "invalid" | "login_taken" | "desk_taken" | "forbidden";

const NAME = /^[\p{L}][\p{L}\s.'’-]{1,79}$/u;
const JOB = /^[\p{L}\d][\p{L}\d\s.'’/+-]{1,79}$/u;
const LOGIN = /^[a-z0-9._-]{3,32}$/;

export async function listEmployees(): Promise<PublicEmployee[]> {
  await connection();
  const db = await getDb();
  const today = workDate(new Date());
  const rows = await db
    .select({
      id: employees.id,
      fullName: employees.fullName,
      jobTitle: employees.jobTitle,
      login: employees.login,
      role: employees.role,
      deskId: employees.deskId,
      deskLabel: desks.label,
      arrivedAt: attendance.arrivedAt,
      leftAt: attendance.leftAt,
      away: attendance.away,
    })
    .from(employees)
    .leftJoin(desks, eq(employees.deskId, desks.id))
    .leftJoin(attendance, and(eq(attendance.employeeId, employees.id), eq(attendance.workDate, today)))
    .orderBy(sql`lower(${employees.fullName})`);

  return rows.map((row) => ({
    id: row.id,
    fullName: row.fullName,
    jobTitle: row.jobTitle,
    login: row.login,
    role: row.role,
    deskId: row.deskId,
    deskLabel: row.deskLabel,
    presence: row.arrivedAt != null && row.leftAt == null ? (row.away == null ? "in" : "out") : "off",
    late: row.arrivedAt != null && isLateArrival(new Date(row.arrivedAt)),
  }));
}

export async function listDesks(): Promise<DeskChoice[]> {
  const db = await getDb();
  return db
    .select({
      id: desks.id,
      label: desks.label,
      occupantId: employees.id,
      occupantName: employees.fullName,
    })
    .from(desks)
    .leftJoin(employees, eq(employees.deskId, desks.id))
    .orderBy(desks.label);
}

type Draft = {
  fullName: string;
  jobTitle: string;
  login: string;
  deskId: string | null;
  password: string;
};

function readDraft(formData: FormData, passwordRequired: boolean): Draft | null {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const jobTitle = String(formData.get("jobTitle") ?? "").trim();
  const login = String(formData.get("login") ?? "").trim().toLowerCase();
  const deskRaw = String(formData.get("deskId") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!NAME.test(fullName) || !JOB.test(jobTitle) || !LOGIN.test(login)) return null;
  if (passwordRequired && (password.length < 8 || password.length > 72)) return null;
  if (!passwordRequired && password.length > 0 && (password.length < 8 || password.length > 72)) {
    return null;
  }

  return {
    fullName,
    jobTitle,
    login,
    deskId: deskRaw || null,
    password,
  };
}

async function deskIsFree(deskId: string, exceptEmployeeId?: string) {
  const db = await getDb();
  const [holder] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(
      exceptEmployeeId
        ? and(eq(employees.deskId, deskId), ne(employees.id, exceptEmployeeId))
        : eq(employees.deskId, deskId),
    )
    .limit(1);
  return !holder;
}

async function loginIsFree(login: string, exceptEmployeeId?: string) {
  const db = await getDb();
  const [holder] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(
      exceptEmployeeId
        ? and(eq(employees.login, login), ne(employees.id, exceptEmployeeId))
        : eq(employees.login, login),
    )
    .limit(1);
  return !holder;
}

export async function createEmployee(
  actorRole: Role,
  formData: FormData,
): Promise<EmployeeError | null> {
  if (actorRole !== "admin") return "forbidden";

  const draft = readDraft(formData, true);
  if (!draft) return "invalid";
  if (!(await loginIsFree(draft.login))) return "login_taken";
  if (draft.deskId && !(await deskIsFree(draft.deskId))) return "desk_taken";

  const db = await getDb();
  const [desk] = draft.deskId
    ? await db.select({ id: desks.id }).from(desks).where(eq(desks.id, draft.deskId)).limit(1)
    : [null];
  if (draft.deskId && !desk) return "invalid";

  const passwordHash = await bcrypt.hash(draft.password, 12);
  await db.insert(employees).values({
    id: crypto.randomUUID(),
    fullName: draft.fullName,
    jobTitle: draft.jobTitle,
    login: draft.login,
    passwordHash,
    role: "employee",
    deskId: draft.deskId,
  });

  return null;
}

export async function updateEmployee(
  actorRole: Role,
  formData: FormData,
): Promise<EmployeeError | null> {
  if (actorRole !== "admin") return "forbidden";

  const id = String(formData.get("id") ?? "");
  const draft = readDraft(formData, false);
  if (!id || !draft) return "invalid";
  if (!(await loginIsFree(draft.login, id))) return "login_taken";
  if (draft.deskId && !(await deskIsFree(draft.deskId, id))) return "desk_taken";

  const db = await getDb();
  const [current] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.id, id))
    .limit(1);
  if (!current) return "invalid";

  if (draft.deskId) {
    const [desk] = await db.select({ id: desks.id }).from(desks).where(eq(desks.id, draft.deskId)).limit(1);
    if (!desk) return "invalid";
  }

  const passwordHash = draft.password ? await bcrypt.hash(draft.password, 12) : null;

  await db
    .update(employees)
    .set({
      fullName: draft.fullName,
      jobTitle: draft.jobTitle,
      login: draft.login,
      deskId: draft.deskId,
      ...(passwordHash ? { passwordHash } : {}),
    })
    .where(eq(employees.id, id));

  if (passwordHash) {
    await db.delete(sessions).where(eq(sessions.employeeId, id));
  }

  return null;
}
