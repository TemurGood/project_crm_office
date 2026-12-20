import "server-only";

import { and, eq, ne } from "drizzle-orm";

import { getDb } from "@/db";
import { desks, employees, floorPlan, zones } from "@/db/schema";
import { zoneKinds, type Role, type ZoneKind } from "@/lib/public-types";

export type { ZoneKind };

export type FloorError = "invalid" | "forbidden" | "taken" | "file";

export type FloorDesk = {
  id: string;
  label: string;
  computerLabel: string;
  x: number;
  y: number;
  employeeId: string | null;
  employeeName: string | null;
};

export type FloorZone = {
  id: string;
  kind: ZoneKind;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FloorPerson = { id: string; fullName: string };

const COMPUTER = /^ПК-\d{2}$/;

function percent(value: number) {
  if (!Number.isFinite(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
}

function isKind(value: string): value is ZoneKind {
  return zoneKinds.includes(value as ZoneKind);
}

export async function getFloor() {
  const db = await getDb();
  const plan = db
    .select({ mime: floorPlan.mime, updatedAt: floorPlan.updatedAt })
    .from(floorPlan)
    .where(eq(floorPlan.id, "main"))
    .get();
  const deskRows = db
    .select({
      id: desks.id,
      label: desks.label,
      computerLabel: desks.computerLabel,
      x: desks.x,
      y: desks.y,
      employeeId: employees.id,
      employeeName: employees.fullName,
    })
    .from(desks)
    .leftJoin(employees, eq(employees.deskId, desks.id))
    .all()
    .sort((a, b) => Number(a.label) - Number(b.label));
  const zoneRows = db.select().from(zones).all();
  const people = db
    .select({ id: employees.id, fullName: employees.fullName })
    .from(employees)
    .orderBy(employees.fullName)
    .all();

  return {
    hasImage: Boolean(plan?.mime),
    updatedAt: plan?.updatedAt ?? 0,
    desks: deskRows,
    zones: zoneRows.filter((zone): zone is FloorZone => isKind(zone.kind)),
    people,
  };
}

export async function readFloorImage() {
  const db = await getDb();
  return db
    .select({ mime: floorPlan.mime, image: floorPlan.image })
    .from(floorPlan)
    .where(eq(floorPlan.id, "main"))
    .get();
}

function imageMime(bytes: Buffer) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function saveFloorImage(actorRole: Role, file: File): Promise<FloorError | null> {
  if (actorRole !== "admin") return "forbidden";
  if (file.size < 1 || file.size > 8 * 1024 * 1024) return "file";

  const image = Buffer.from(await file.arrayBuffer());
  const mime = imageMime(image);
  if (!mime) return "file";

  const db = await getDb();
  db.update(floorPlan)
    .set({ mime, image, updatedAt: Date.now() })
    .where(eq(floorPlan.id, "main"))
    .run();
  return null;
}

async function labelTaken(label: string, exceptId?: string) {
  const db = await getDb();
  const row = db
    .select({ id: desks.id })
    .from(desks)
    .where(exceptId ? and(eq(desks.label, label), ne(desks.id, exceptId)) : eq(desks.label, label))
    .get();
  return Boolean(row);
}

async function computerTaken(computerLabel: string, exceptId?: string) {
  const db = await getDb();
  const row = db
    .select({ id: desks.id })
    .from(desks)
    .where(
      exceptId
        ? and(eq(desks.computerLabel, computerLabel), ne(desks.id, exceptId))
        : eq(desks.computerLabel, computerLabel),
    )
    .get();
  return Boolean(row);
}

export async function saveDesk(actorRole: Role, formData: FormData): Promise<FloorError | null> {
  if (actorRole !== "admin") return "forbidden";

  const existingId = String(formData.get("id") ?? "");
  const label = String(formData.get("label") ?? "").trim();
  const computerLabel = String(formData.get("computer") ?? "").trim().toUpperCase().replace(/^PC-/, "ПК-");
  const x = percent(Number(formData.get("x")));
  const y = percent(Number(formData.get("y")));
  const employeeId = String(formData.get("employeeId") ?? "") || null;

  if (!/^\d{1,2}$/.test(label) || !COMPUTER.test(computerLabel) || x === null || y === null) return "invalid";
  if (await labelTaken(label, existingId || undefined)) return "taken";
  if (await computerTaken(computerLabel, existingId || undefined)) return "taken";

  const db = await getDb();
  if (employeeId) {
    const person = db.select({ id: employees.id }).from(employees).where(eq(employees.id, employeeId)).get();
    if (!person) return "invalid";
  }

  const id = existingId || crypto.randomUUID();
  if (existingId) {
    const current = db.select({ id: desks.id }).from(desks).where(eq(desks.id, existingId)).get();
    if (!current) return "invalid";
    db.update(desks).set({ label, computerLabel, x, y }).where(eq(desks.id, id)).run();
  } else {
    db.insert(desks).values({ id, label, computerLabel, x, y }).run();
  }

  db.update(employees).set({ deskId: null }).where(eq(employees.deskId, id)).run();
  if (employeeId) {
    db.update(employees).set({ deskId: null }).where(eq(employees.id, employeeId)).run();
    db.update(employees).set({ deskId: id }).where(eq(employees.id, employeeId)).run();
  }
  return null;
}

export async function moveDesk(actorRole: Role, formData: FormData): Promise<FloorError | null> {
  if (actorRole !== "admin") return "forbidden";
  const id = String(formData.get("id") ?? "");
  const x = percent(Number(formData.get("x")));
  const y = percent(Number(formData.get("y")));
  if (!id || x === null || y === null) return "invalid";

  const db = await getDb();
  const current = db.select({ id: desks.id }).from(desks).where(eq(desks.id, id)).get();
  if (!current) return "invalid";
  db.update(desks).set({ x, y }).where(eq(desks.id, id)).run();
  return null;
}

export async function removeDesk(actorRole: Role, formData: FormData): Promise<FloorError | null> {
  if (actorRole !== "admin") return "forbidden";
  const id = String(formData.get("id") ?? "");
  if (!id) return "invalid";
  const db = await getDb();
  db.update(employees).set({ deskId: null }).where(eq(employees.deskId, id)).run();
  db.delete(desks).where(eq(desks.id, id)).run();
  return null;
}

export async function saveZone(actorRole: Role, formData: FormData): Promise<FloorError | null> {
  if (actorRole !== "admin") return "forbidden";
  const kind = String(formData.get("kind") ?? "");
  const x = percent(Number(formData.get("x")));
  const y = percent(Number(formData.get("y")));
  const width = percent(Number(formData.get("width")));
  const height = percent(Number(formData.get("height")));
  if (!isKind(kind) || x === null || y === null || width === null || height === null) return "invalid";
  if (width < 4 || height < 4) return "invalid";

  const db = await getDb();
  db.insert(zones)
    .values({
      id: crypto.randomUUID(),
      kind,
      x,
      y,
      width: Math.min(width, 100 - x),
      height: Math.min(height, 100 - y),
    })
    .run();
  return null;
}

export async function removeZone(actorRole: Role, formData: FormData): Promise<FloorError | null> {
  if (actorRole !== "admin") return "forbidden";
  const id = String(formData.get("id") ?? "");
  if (!id) return "invalid";
  const db = await getDb();
  db.delete(zones).where(eq(zones.id, id)).run();
  return null;
}
