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

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id),
  expiresAt: integer("expires_at").notNull(),
});

export type Role = "admin" | "employee";
