import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { connection } from "next/server";

import { getDb } from "@/db";
import { attendance, desks, employees, positions } from "@/db/schema";
import { formatClock, workDate } from "@/lib/day";
import { getFloor, type FloorZone } from "@/lib/floor";
import type { OfficeLive, OfficeLivePerson } from "@/lib/public-types";

export type { OfficeLive, OfficeLivePerson };

const COLORS = ["#e25b2a", "#1c6b5c", "#2f5d9f", "#b45309", "#7c3aed", "#be185d", "#0f766e", "#a16207"];

function colorFor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

function zoneAt(zones: FloorZone[], x: number, y: number) {
  const hits = zones.filter(
    (zone) => x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height,
  );
  hits.sort((a, b) => a.width * a.height - b.width * b.height);
  return hits[0] ?? null;
}

export async function officeLive(): Promise<OfficeLive> {
  await connection();
  const db = await getDb();
  const today = workDate(new Date());
  const floor = await getFloor();
  const rows = db
    .select({
      id: employees.id,
      name: employees.fullName,
      deskLabel: desks.label,
      computerLabel: desks.computerLabel,
      deskX: desks.x,
      deskY: desks.y,
      arrivedAt: attendance.arrivedAt,
      place: positions.place,
      x: positions.x,
      y: positions.y,
      updatedAt: positions.updatedAt,
    })
    .from(employees)
    .innerJoin(
      attendance,
      and(eq(attendance.employeeId, employees.id), eq(attendance.workDate, today), isNull(attendance.leftAt)),
    )
    .leftJoin(desks, eq(employees.deskId, desks.id))
    .leftJoin(positions, eq(positions.employeeId, employees.id))
    .where(isNull(attendance.away))
    .all();

  const people: OfficeLivePerson[] = [];
  for (const row of rows) {
    const live = row.place === "office" && row.x != null && row.y != null;
    const x = live ? row.x : row.deskX;
    const y = live ? row.y : row.deskY;
    if (x == null || y == null) continue;

    const zone = zoneAt(floor.zones, x, y);
    const marked = live && row.updatedAt != null ? row.updatedAt : row.arrivedAt;
    people.push({
      id: row.id,
      name: row.name,
      x,
      y,
      color: colorFor(row.id),
      spotKind: zone ? "zone" : row.deskLabel ? "desk" : "none",
      deskLabel: row.deskLabel,
      computerLabel: row.computerLabel,
      zoneKind: zone?.kind ?? null,
      markedAt: formatClock(marked),
    });
  }

  people.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return {
    hasImage: floor.hasImage,
    updatedAt: floor.updatedAt,
    zones: floor.zones,
    people,
  };
}
