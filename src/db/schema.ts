import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const desks = sqliteTable("desks", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  x: real("x").notNull(),
  y: real("y").notNull(),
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

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id),
  expiresAt: integer("expires_at").notNull(),
});

export type Role = "admin" | "employee";
