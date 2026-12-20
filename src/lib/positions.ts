import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { getDb } from "@/db";
import { attendance, employees, positions } from "@/db/schema";
import { workDate } from "@/lib/day";
import type { LivePoint, PositionPlace, PositionSource } from "@/lib/public-types";
import { isTrackedEmployee } from "@/lib/tracked";

export type IncomingPoint = {
  employeeId: string;
  place: PositionPlace;
  x?: number;
  y?: number;
  latitude?: number;
  longitude?: number;
};

const sources = new Set<PositionSource>(["simulation", "sensor", "phone"]);

export function readCommandKey() {
  const file = path.join(process.cwd(), "data", "position.key");
  if (!fs.existsSync(file)) return null;
  const key = fs.readFileSync(file, "utf8").trim();
  return key || null;
}

export function commandKeyMatches(header: string | null) {
  const expected = readCommandKey();
  if (!expected || !header) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(header.trim());
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function percent(value: number | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
}

function openModes(now: Date) {
  const db = getDb();
  return db.then((database) => {
    const rows = database
      .select({ employeeId: attendance.employeeId, away: attendance.away })
      .from(attendance)
      .where(and(eq(attendance.workDate, workDate(now)), isNull(attendance.leftAt)))
      .all();
    return new Map(rows.map((row) => [row.employeeId, row.away == null ? "office" : "city"] as const));
  });
}

export async function recordPoints(source: PositionSource, incoming: IncomingPoint[]) {
  await connection();
  if (!sources.has(source) || incoming.length > 50) return;
  const db = await getDb();
  const modes = await openModes(new Date());
  const now = Date.now();

  for (const point of incoming) {
    const expected = modes.get(point.employeeId);
    if (!expected || point.place !== expected) {
      db.delete(positions).where(eq(positions.employeeId, point.employeeId)).run();
      continue;
    }

    if (point.place === "office") {
      const x = percent(point.x);
      const y = percent(point.y);
      if (x == null || y == null) continue;
      db.insert(positions)
        .values({
          employeeId: point.employeeId,
          place: "office",
          x,
          y,
          latitude: null,
          longitude: null,
          source,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: positions.employeeId,
          set: { place: "office", x, y, latitude: null, longitude: null, source, updatedAt: now },
        })
        .run();
      continue;
    }

    const latitude = Number(point.latitude);
    const longitude = Number(point.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) continue;
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) continue;
    const lat = Math.round(latitude * 1e5) / 1e5;
    const lng = Math.round(longitude * 1e5) / 1e5;
    db.insert(positions)
      .values({
        employeeId: point.employeeId,
        place: "city",
        x: null,
        y: null,
        latitude: lat,
        longitude: lng,
        source,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: positions.employeeId,
        set: { place: "city", x: null, y: null, latitude: lat, longitude: lng, source, updatedAt: now },
      })
      .run();
  }
}

export async function recordPhone(employeeId: string, latitude: number, longitude: number) {
  await connection();
  if (!isTrackedEmployee(employeeId)) return false;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return false;
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return false;

  const db = await getDb();
  const open = (await openModes(new Date())).has(employeeId);
  if (!open) {
    db.delete(positions).where(eq(positions.employeeId, employeeId)).run();
    return false;
  }

  const lat = Math.round(latitude * 1e5) / 1e5;
  const lng = Math.round(longitude * 1e5) / 1e5;
  const now = Date.now();
  db.insert(positions)
    .values({
      employeeId,
      place: "city",
      x: null,
      y: null,
      latitude: lat,
      longitude: lng,
      source: "phone",
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: positions.employeeId,
      set: { place: "city", x: null, y: null, latitude: lat, longitude: lng, source: "phone", updatedAt: now },
    })
    .run();
  return true;
}

export async function clearPosition(employeeId: string) {
  const db = await getDb();
  db.delete(positions).where(eq(positions.employeeId, employeeId)).run();
}

export async function listLive(): Promise<LivePoint[]> {
  await connection();
  const db = await getDb();
  const today = workDate(new Date());
  const rows = db
    .select({
      employeeId: positions.employeeId,
      name: employees.fullName,
      place: positions.place,
      x: positions.x,
      y: positions.y,
      latitude: positions.latitude,
      longitude: positions.longitude,
      source: positions.source,
      workDate: attendance.workDate,
      leftAt: attendance.leftAt,
    })
    .from(positions)
    .innerJoin(employees, eq(employees.id, positions.employeeId))
    .leftJoin(
      attendance,
      and(eq(attendance.employeeId, positions.employeeId), eq(attendance.workDate, today)),
    )
    .all();

  const visible: LivePoint[] = [];
  for (const row of rows) {
    if (row.workDate !== today || row.leftAt != null) {
      db.delete(positions).where(eq(positions.employeeId, row.employeeId)).run();
      continue;
    }
    visible.push({
      employeeId: row.employeeId,
      name: row.name,
      place: row.place,
      x: row.x,
      y: row.y,
      latitude: row.latitude,
      longitude: row.longitude,
      source: row.source,
    });
  }
  return visible;
}
