import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { attendance, desks, employees } from "@/db/schema";
import { isLateArrival, workDate } from "@/lib/day";
import { getCurrentUser, type CurrentUser } from "@/lib/session";

export type WorkDay = {
  arrivedAt: number;
  leftAt: number | null;
  late: boolean;
};

export type OwnDesk = {
  label: string;
  computerLabel: string;
} | null;

export type MissingPerson = {
  id: string;
  fullName: string;
  jobTitle: string;
  deskLabel: string | null;
  computerLabel: string | null;
};

export async function todayFor(employeeId: string): Promise<WorkDay | null> {
  await connection();
  const db = await getDb();
  const row = db
    .select()
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate(new Date()))))
    .get();
  if (!row) return null;
  return {
    arrivedAt: row.arrivedAt,
    leftAt: row.leftAt,
    late: isLateArrival(new Date(row.arrivedAt)),
  };
}

export async function ownDesk(deskId: string | null): Promise<OwnDesk> {
  if (!deskId) return null;
  const db = await getDb();
  const desk = db
    .select({ label: desks.label, computerLabel: desks.computerLabel })
    .from(desks)
    .where(eq(desks.id, deskId))
    .get();
  return desk ?? null;
}

export async function markArrived(employeeId: string) {
  await connection();
  const now = new Date();
  const db = await getDb();
  const existing = db
    .select({ id: attendance.id })
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate(now))))
    .get();
  if (existing) return;

  db.insert(attendance)
    .values({
      id: crypto.randomUUID(),
      employeeId,
      workDate: workDate(now),
      arrivedAt: now.getTime(),
      leftAt: null,
    })
    .run();
}

export async function markLeft(employeeId: string) {
  await connection();
  const now = new Date();
  const db = await getDb();
  const existing = db
    .select({ id: attendance.id, leftAt: attendance.leftAt })
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate(now))))
    .get();
  if (!existing || existing.leftAt != null) return;

  db.update(attendance).set({ leftAt: now.getTime() }).where(eq(attendance.id, existing.id)).run();
}

export async function missingAfterGrace(): Promise<{ ready: boolean; people: MissingPerson[] }> {
  await connection();
  const now = new Date();
  if (!isLateArrival(now)) return { ready: false, people: [] };

  const db = await getDb();
  const rows = db
    .select({
      id: employees.id,
      fullName: employees.fullName,
      jobTitle: employees.jobTitle,
      deskLabel: desks.label,
      computerLabel: desks.computerLabel,
      arrivedAt: attendance.arrivedAt,
    })
    .from(employees)
    .leftJoin(desks, eq(employees.deskId, desks.id))
    .leftJoin(
      attendance,
      and(eq(attendance.employeeId, employees.id), eq(attendance.workDate, workDate(now))),
    )
    .where(eq(employees.role, "employee"))
    .orderBy(sql`${employees.fullName} collate nocase`)
    .all();

  return {
    ready: true,
    people: rows.flatMap((row) =>
      row.arrivedAt == null
        ? [
            {
              id: row.id,
              fullName: row.fullName,
              jobTitle: row.jobTitle,
              deskLabel: row.deskLabel,
              computerLabel: row.computerLabel,
            },
          ]
        : [],
    ),
  };
}

export async function openForStaff(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "employee") {
    const day = await todayFor(user.id);
    if (!day) redirect("/");
  }
  return user;
}
