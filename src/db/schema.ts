import { blob, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const desks = sqliteTable("desks", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  computerLabel: text("computer_label").notNull().default(""),
  x: real("x").notNull(),
  y: real("y").notNull(),
});

export const zones = sqliteTable("zones", {
  id: text("id").primaryKey(),
  kind: text("kind", {
    enum: ["reception", "kitchen", "meeting", "restroom", "server", "lounge"],
  }).notNull(),
  x: real("x").notNull(),
  y: real("y").notNull(),
  width: real("width").notNull(),
  height: real("height").notNull(),
});

export const floorPlan = sqliteTable("floor_plan", {
  id: text("id").primaryKey(),
  mime: text("mime"),
  image: blob("image", { mode: "buffer" }),
  updatedAt: integer("updated_at").notNull(),
});

export const employees = sqliteTable(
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

export const clients = sqliteTable("clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
});

export const requests = sqliteTable("requests", {
  id: text("id").primaryKey(),
  clientId: text("client_id")
    .notNull()
    .references(() => clients.id),
  description: text("description").notNull(),
  status: text("status", { enum: ["new", "assigned", "in_progress", "done"] }).notNull(),
  assigneeId: text("assignee_id").references(() => employees.id),
  dueOn: text("due_on").notNull(),
});

export const attendance = sqliteTable(
  "attendance",
  {
    id: text("id").primaryKey(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id),
    workDate: text("work_date").notNull(),
    arrivedAt: integer("arrived_at").notNull(),
    leftAt: integer("left_at"),
    away: integer("away"),
  },
  (table) => [uniqueIndex("attendance_employee_day").on(table.employeeId, table.workDate)],
);

export const outings = sqliteTable("outings", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id),
  workDate: text("work_date").notNull(),
  startedAt: integer("started_at").notNull(),
  endedAt: integer("ended_at"),
  reason: text("reason", { enum: ["lunch", "field", "personal"] })
    .notNull()
    .default("personal"),
  requestId: text("request_id").references(() => requests.id),
});

export const positions = sqliteTable("positions", {
  employeeId: text("employee_id")
    .primaryKey()
    .references(() => employees.id),
  place: text("place", { enum: ["office", "city"] }).notNull(),
  x: real("x"),
  y: real("y"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  source: text("source", { enum: ["simulation", "sensor", "phone"] }).notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id),
  expiresAt: integer("expires_at").notNull(),
});

export type Role = "admin" | "employee";
