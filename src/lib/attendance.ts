import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { attendance, clients, desks, employees, outings, positions, requests } from "@/db/schema";
import { isLateArrival, workDate } from "@/lib/day";
import { OFFICE_POINT } from "@/lib/office-point";
import type { OutingReason } from "@/lib/public-types";
import { getCurrentUser, type CurrentUser } from "@/lib/session";
import { isTrackedEmployee } from "@/lib/tracked";

export type WorkDay = {
  arrivedAt: number;
  leftAt: number | null;
  away: number | null;
  late: boolean;
  reason: OutingReason | null;
};

export type FieldRequest = {
  id: string;
  clientName: string;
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
  const [row] = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate(new Date()))))
    .limit(1);
  if (!row) return null;
  const openOuting = (
    await db
      .select({ reason: outings.reason, endedAt: outings.endedAt })
      .from(outings)
      .where(and(eq(outings.employeeId, employeeId), eq(outings.workDate, row.workDate)))
  ).find((item) => item.endedAt == null);

  return {
    arrivedAt: row.arrivedAt,
    leftAt: row.leftAt,
    away: row.away,
    late: isLateArrival(new Date(row.arrivedAt)),
    reason: row.away == null ? null : (openOuting?.reason ?? "personal"),
  };
}

export async function fieldRequests(employeeId: string): Promise<FieldRequest[]> {
  const db = await getDb();
  return (
    await db
      .select({ id: requests.id, clientName: clients.name, status: requests.status })
      .from(requests)
      .innerJoin(clients, eq(requests.clientId, clients.id))
      .where(eq(requests.assigneeId, employeeId))
  )
    .filter((row) => row.status !== "done")
    .map((row) => ({ id: row.id, clientName: row.clientName }));
}

export async function ownDesk(deskId: string | null): Promise<OwnDesk> {
  if (!deskId) return null;
  const db = await getDb();
  const [desk] = await db
    .select({ label: desks.label, computerLabel: desks.computerLabel })
    .from(desks)
    .where(eq(desks.id, deskId))
    .limit(1);
  return desk ?? null;
}

export async function markArrived(employeeId: string) {
  await connection();
  const now = new Date();
  const db = await getDb();
  const [existing] = await db
    .select({ id: attendance.id })
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate(now))))
    .limit(1);
  if (existing) return;

  await db.insert(attendance).values({
    id: crypto.randomUUID(),
    employeeId,
    workDate: workDate(now),
    arrivedAt: now.getTime(),
    leftAt: null,
  });
}

export async function markLeft(employeeId: string) {
  await connection();
  const now = new Date();
  const db = await getDb();
  const [existing] = await db
    .select({ id: attendance.id, leftAt: attendance.leftAt })
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate(now))))
    .limit(1);
  if (!existing || existing.leftAt != null) return;

  const stamp = now.getTime();
  await db.update(attendance).set({ leftAt: stamp, away: null }).where(eq(attendance.id, existing.id));
  await closeOpenOuting(db, employeeId, workDate(now), stamp);
  await db.delete(positions).where(eq(positions.employeeId, employeeId));
}

async function closeOpenOuting(
  db: Awaited<ReturnType<typeof getDb>>,
  employeeId: string,
  day: string,
  endedAt: number,
) {
  const open = (
    await db
      .select({ id: outings.id, endedAt: outings.endedAt })
      .from(outings)
      .where(and(eq(outings.employeeId, employeeId), eq(outings.workDate, day)))
  ).find((row) => row.endedAt == null);
  if (open) await db.update(outings).set({ endedAt }).where(eq(outings.id, open.id));
}

function isReason(value: string): value is OutingReason {
  return value === "lunch" || value === "field" || value === "personal";
}

export async function leaveOffice(employeeId: string, reasonRaw: string, requestIdRaw: string) {
  await connection();
  if (!isReason(reasonRaw)) return;
  const now = new Date();
  const day = workDate(now);
  const db = await getDb();
  const [current] = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, day)))
    .limit(1);
  if (!current || current.leftAt != null || current.away != null) return;

  let requestId: string | null = null;
  if (reasonRaw === "field") {
    requestId = requestIdRaw || null;
    if (!requestId) return;
    const [request] = await db
      .select({ id: requests.id, assigneeId: requests.assigneeId, status: requests.status })
      .from(requests)
      .where(eq(requests.id, requestId))
      .limit(1);
    if (!request || request.assigneeId !== employeeId || request.status === "done") return;
  }

  const stamp = now.getTime();
  await db.update(attendance).set({ away: stamp }).where(eq(attendance.id, current.id));
  await db.insert(outings).values({
    id: crypto.randomUUID(),
    employeeId,
    workDate: day,
    startedAt: stamp,
    endedAt: null,
    reason: reasonRaw,
    requestId,
  });
  const [livePhone] = isTrackedEmployee(employeeId)
    ? await db
        .select({
          source: positions.source,
          latitude: positions.latitude,
          longitude: positions.longitude,
        })
        .from(positions)
        .where(eq(positions.employeeId, employeeId))
        .limit(1)
    : [null];
  const keepPhone =
    livePhone?.source === "phone" && livePhone.latitude != null && livePhone.longitude != null;

  if (!keepPhone) {
    await db
      .insert(positions)
      .values({
        employeeId,
        place: "city",
        x: null,
        y: null,
        latitude: OFFICE_POINT.latitude,
        longitude: OFFICE_POINT.longitude,
        source: "sensor",
        updatedAt: stamp,
      })
      .onConflictDoUpdate({
        target: positions.employeeId,
        set: {
          place: "city",
          x: null,
          y: null,
          latitude: OFFICE_POINT.latitude,
          longitude: OFFICE_POINT.longitude,
          source: "sensor",
          updatedAt: stamp,
        },
      });
  }
}

export async function returnOffice(employeeId: string) {
  await connection();
  const now = new Date();
  const day = workDate(now);
  const db = await getDb();
  const [current] = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, day)))
    .limit(1);
  if (!current || current.leftAt != null || current.away == null) return;

  await db.update(attendance).set({ away: null }).where(eq(attendance.id, current.id));
  await closeOpenOuting(db, employeeId, day, now.getTime());
  if (!isTrackedEmployee(employeeId)) {
    await db.delete(positions).where(eq(positions.employeeId, employeeId));
  }
}

export async function missingAfterGrace(): Promise<{ ready: boolean; people: MissingPerson[] }> {
  await connection();
  const now = new Date();
  if (!isLateArrival(now)) return { ready: false, people: [] };

  const db = await getDb();
  const rows = await db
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
    .orderBy(sql`lower(${employees.fullName})`);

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

export async function openForMap(): Promise<CurrentUser> {
  const user = await openForStaff();
  if (user.role === "employee") {
    const day = await todayFor(user.id);
    if (!day || day.leftAt != null) redirect("/");
  }
  return user;
}
