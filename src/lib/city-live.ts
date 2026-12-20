import "server-only";

import { and, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { attendance, clients, employees, outings, positions, requests } from "@/db/schema";
import { formatClock, workDate } from "@/lib/day";
import { OFFICE_POINT } from "@/lib/office-point";
import type { CityLive, CityLivePerson, OutingReason } from "@/lib/public-types";
import { TRACKED_EMPLOYEE_ID, isTrackedEmployee } from "@/lib/tracked";

function isReason(value: string | null | undefined): value is OutingReason {
  return value === "lunch" || value === "field" || value === "personal";
}

export async function cityLive(): Promise<CityLive> {
  await connection();
  const db = await getDb();
  const today = workDate(new Date());

  const requestRows = db
    .select({
      id: requests.id,
      name: clients.name,
      address: clients.address,
      latitude: clients.latitude,
      longitude: clients.longitude,
      status: requests.status,
    })
    .from(requests)
    .innerJoin(clients, eq(requests.clientId, clients.id))
    .where(ne(requests.status, "done"))
    .all();

  const peopleRows = db
    .select({
      id: employees.id,
      name: employees.fullName,
      away: attendance.away,
      latitude: positions.latitude,
      longitude: positions.longitude,
      place: positions.place,
      updatedAt: positions.updatedAt,
      reason: outings.reason,
      startedAt: outings.startedAt,
      endedAt: outings.endedAt,
      requestName: clients.name,
    })
    .from(employees)
    .innerJoin(
      attendance,
      and(
        eq(attendance.employeeId, employees.id),
        eq(attendance.workDate, today),
        isNull(attendance.leftAt),
        or(isNotNull(attendance.away), eq(employees.id, TRACKED_EMPLOYEE_ID)),
      ),
    )
    .leftJoin(positions, eq(positions.employeeId, employees.id))
    .leftJoin(
      outings,
      and(eq(outings.employeeId, employees.id), eq(outings.workDate, today), isNull(outings.endedAt)),
    )
    .leftJoin(requests, eq(outings.requestId, requests.id))
    .leftJoin(clients, eq(requests.clientId, clients.id))
    .all();

  const people: CityLivePerson[] = peopleRows.map((row) => {
    const away = row.away != null;
    return {
      id: row.id,
      name: row.name,
      latitude: row.place === "city" && row.latitude != null ? row.latitude : OFFICE_POINT.latitude,
      longitude: row.place === "city" && row.longitude != null ? row.longitude : OFFICE_POINT.longitude,
      reason: away ? (isReason(row.reason) ? row.reason : "personal") : null,
      leftAt: away ? formatClock(row.startedAt ?? row.away ?? Date.now()) : null,
      requestName: away ? row.requestName : null,
      inOffice: !away,
      tracked: isTrackedEmployee(row.id),
      markedAt: row.updatedAt != null ? formatClock(row.updatedAt) : null,
    };
  });

  people.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return {
    office: OFFICE_POINT,
    requests: requestRows.map((row) => ({
      id: row.id,
      name: row.name,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
    })),
    people,
  };
}
