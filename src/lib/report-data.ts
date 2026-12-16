import "server-only";

import { and, eq, gte, lte, sql } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { attendance, employees, outings } from "@/db/schema";
import { buildReportFile, type ReportLabels } from "@/lib/report-xlsx";
import type { DaySlice, OutsideSpan } from "@/lib/report";

export function parseReportRange(from: string | null, to: string | null) {
  if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  if (from > to) return null;
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if ((end - start) / 86400000 > 366) return null;
  return { from, to };
}

export async function reportFile(from: string, to: string, labels: ReportLabels) {
  await connection();
  const db = await getDb();
  const people = db
    .select({ id: employees.id, name: employees.fullName })
    .from(employees)
    .orderBy(sql`${employees.fullName} collate nocase`)
    .all();
  const days = db
    .select({
      employeeId: attendance.employeeId,
      employeeName: employees.fullName,
      workDate: attendance.workDate,
      arrivedAt: attendance.arrivedAt,
      leftAt: attendance.leftAt,
      away: attendance.away,
    })
    .from(attendance)
    .innerJoin(employees, eq(employees.id, attendance.employeeId))
    .where(and(gte(attendance.workDate, from), lte(attendance.workDate, to)))
    .all();
  const trips = db
    .select({
      employeeId: outings.employeeId,
      workDate: outings.workDate,
      startedAt: outings.startedAt,
      endedAt: outings.endedAt,
    })
    .from(outings)
    .where(and(gte(outings.workDate, from), lte(outings.workDate, to)))
    .all();

  const slices: DaySlice[] = days.map((day) => {
    const outside: OutsideSpan[] = trips
      .filter((trip) => trip.employeeId === day.employeeId && trip.workDate === day.workDate)
      .map((trip) => ({ start: trip.startedAt, end: trip.endedAt }));
    if (outside.length === 0 && day.away != null) outside.push({ start: day.away, end: day.leftAt });
    return {
      employeeId: day.employeeId,
      employeeName: day.employeeName,
      workDate: day.workDate,
      arrivedAt: day.arrivedAt,
      leftAt: day.leftAt,
      outside,
    };
  });

  return buildReportFile(people, slices, labels);
}
