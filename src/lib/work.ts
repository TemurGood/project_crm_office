import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { clients, employees, requests } from "@/db/schema";
import {
  requestStatuses,
  type ClientRow,
  type PersonOption,
  type RequestRow,
  type RequestStatus,
  type Role,
} from "@/lib/public-types";

export type WorkError = "invalid" | "forbidden" | "needs_assignee";

const NAME = /^[\p{L}\d][\p{L}\d\s.'’«»"-]{1,79}$/u;

function normalizePhone(value: string) {
  const compact = value.replace(/[^\d+]/g, "");
  const match = compact.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  if (!match) return null;
  return `+998 ${match[1]} ${match[2]} ${match[3]} ${match[4]}`;
}

function readPoint(formData: FormData) {
  const latitude = Number(formData.get("latitude"));
  const longitude = Number(formData.get("longitude"));
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return null;
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;
  return {
    latitude: Math.round(latitude * 1e6) / 1e6,
    longitude: Math.round(longitude * 1e6) / 1e6,
  };
}

function isStatus(value: string): value is RequestStatus {
  return requestStatuses.includes(value as RequestStatus);
}

export async function listClients(): Promise<ClientRow[]> {
  const db = await getDb();
  return db.select().from(clients).orderBy(clients.name).all();
}

export async function listPeople(): Promise<PersonOption[]> {
  const db = await getDb();
  return db
    .select({ id: employees.id, fullName: employees.fullName })
    .from(employees)
    .where(eq(employees.role, "employee"))
    .orderBy(employees.fullName)
    .all();
}

export async function listRequests(status?: RequestStatus): Promise<RequestRow[]> {
  const db = await getDb();
  const base = db
    .select({
      id: requests.id,
      clientId: requests.clientId,
      clientName: clients.name,
      address: clients.address,
      description: requests.description,
      status: requests.status,
      assigneeId: requests.assigneeId,
      assigneeName: employees.fullName,
      dueOn: requests.dueOn,
    })
    .from(requests)
    .innerJoin(clients, eq(requests.clientId, clients.id))
    .leftJoin(employees, eq(requests.assigneeId, employees.id));

  if (status) return base.where(eq(requests.status, status)).orderBy(requests.dueOn).all();
  return base.orderBy(requests.dueOn).all();
}

export function parseStatus(value: string | undefined): RequestStatus | undefined {
  if (!value || !isStatus(value)) return undefined;
  return value;
}

export async function createClient(actorRole: Role, formData: FormData): Promise<WorkError | null> {
  if (actorRole !== "admin") return "forbidden";

  const name = String(formData.get("name") ?? "").trim();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const address = String(formData.get("address") ?? "").trim();
  const point = readPoint(formData);
  if (!NAME.test(name) || !phone || address.length < 4 || address.length > 120 || !point) {
    return "invalid";
  }

  const db = await getDb();
  db.insert(clients)
    .values({
      id: crypto.randomUUID(),
      name,
      phone,
      address,
      latitude: point.latitude,
      longitude: point.longitude,
    })
    .run();
  return null;
}

function readDue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return value;
}

export async function createRequest(actorRole: Role, formData: FormData): Promise<WorkError | null> {
  if (actorRole !== "admin") return "forbidden";

  const clientId = String(formData.get("clientId") ?? "");
  const description = String(formData.get("description") ?? "").trim();
  const dueOn = readDue(String(formData.get("dueOn") ?? ""));
  const assigneeId = String(formData.get("assigneeId") ?? "") || null;
  if (!clientId || description.length < 8 || description.length > 400 || !dueOn) return "invalid";

  const db = await getDb();
  const client = db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId)).get();
  if (!client) return "invalid";
  if (assigneeId) {
    const person = db
      .select({ id: employees.id, role: employees.role })
      .from(employees)
      .where(eq(employees.id, assigneeId))
      .get();
    if (!person || person.role !== "employee") return "invalid";
  }

  db.insert(requests)
    .values({
      id: crypto.randomUUID(),
      clientId,
      description,
      status: assigneeId ? "assigned" : "new",
      assigneeId,
      dueOn,
    })
    .run();
  return null;
}

export async function assignRequest(actorRole: Role, formData: FormData): Promise<WorkError | null> {
  if (actorRole !== "admin") return "forbidden";

  const requestId = String(formData.get("requestId") ?? "");
  const assigneeId = String(formData.get("assigneeId") ?? "");
  if (!requestId || !assigneeId) return "invalid";

  const db = await getDb();
  const request = db
    .select({ id: requests.id, status: requests.status })
    .from(requests)
    .where(eq(requests.id, requestId))
    .get();
  const person = db
    .select({ id: employees.id, role: employees.role })
    .from(employees)
    .where(eq(employees.id, assigneeId))
    .get();
  if (!request || !person || person.role !== "employee") return "invalid";

  db.update(requests)
    .set({
      assigneeId,
      status: request.status === "new" ? "assigned" : request.status,
    })
    .where(eq(requests.id, requestId))
    .run();
  return null;
}

export async function updateRequestStatus(actorRole: Role, formData: FormData): Promise<WorkError | null> {
  if (actorRole !== "admin") return "forbidden";

  const requestId = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!requestId || !isStatus(status)) return "invalid";

  const db = await getDb();
  const request = db
    .select({ id: requests.id, assigneeId: requests.assigneeId })
    .from(requests)
    .where(eq(requests.id, requestId))
    .get();
  if (!request) return "invalid";
  if ((status === "assigned" || status === "in_progress") && !request.assigneeId) return "needs_assignee";

  db.update(requests)
    .set({
      status,
      assigneeId: status === "new" ? null : request.assigneeId,
    })
    .where(eq(requests.id, requestId))
    .run();
  return null;
}
