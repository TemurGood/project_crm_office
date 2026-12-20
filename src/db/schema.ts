import {
  bigint,
  customType,
  doublePrecision,
  pgTable,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const millis = (name: string) => bigint(name, { mode: "number" });

export const desks = pgTable("desks", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  computerLabel: text("computer_label").notNull().default(""),
  x: doublePrecision("x").notNull(),
  y: doublePrecision("y").notNull(),
});

export const zones = pgTable("zones", {
  id: text("id").primaryKey(),
  kind: text("kind", {
    enum: ["reception", "kitchen", "meeting", "restroom", "server", "lounge"],
  }).notNull(),
  x: doublePrecision("x").notNull(),
  y: doublePrecision("y").notNull(),
  width: doublePrecision("width").notNull(),
  height: doublePrecision("height").notNull(),
});

export const floorPlan = pgTable("floor_plan", {
  id: text("id").primaryKey(),
  mime: text("mime"),
  image: bytea("image"),
  updatedAt: millis("updated_at").notNull(),
});

export const employees = pgTable(
  "employees",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    jobTitle: text("job_title").notNull(),
    login: text("login").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["admin", "employee"] }).notNull(),
    deskId: text("desk_id").references(() => desks.id),
  },
  (table) => [
    uniqueIndex("employees_login_unique").on(table.login),
    uniqueIndex("employees_desk_unique").on(table.deskId),
  ],
);

export const clients = pgTable("clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
});

export const requests = pgTable("requests", {
  id: text("id").primaryKey(),
  clientId: text("client_id")
    .notNull()
    .references(() => clients.id),
  description: text("description").notNull(),
  status: text("status", { enum: ["new", "assigned", "in_progress", "done"] }).notNull(),
  assigneeId: text("assignee_id").references(() => employees.id),
  dueOn: text("due_on").notNull(),
});

export const attendance = pgTable(
  "attendance",
  {
    id: text("id").primaryKey(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id),
    workDate: text("work_date").notNull(),
    arrivedAt: millis("arrived_at").notNull(),
    leftAt: millis("left_at"),
    away: millis("away"),
  },
  (table) => [uniqueIndex("attendance_employee_day").on(table.employeeId, table.workDate)],
);

export const outings = pgTable("outings", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id),
  workDate: text("work_date").notNull(),
  startedAt: millis("started_at").notNull(),
  endedAt: millis("ended_at"),
  reason: text("reason", { enum: ["lunch", "field", "personal"] })
    .notNull()
    .default("personal"),
  requestId: text("request_id").references(() => requests.id),
});

export const positions = pgTable("positions", {
  employeeId: text("employee_id")
    .primaryKey()
    .references(() => employees.id),
  place: text("place", { enum: ["office", "city"] }).notNull(),
  x: doublePrecision("x"),
  y: doublePrecision("y"),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  source: text("source", { enum: ["simulation", "sensor", "phone"] }).notNull(),
  updatedAt: millis("updated_at").notNull(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id),
  expiresAt: millis("expires_at").notNull(),
});

export type Role = "admin" | "employee";
