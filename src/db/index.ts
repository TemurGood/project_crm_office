import "server-only";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";

import * as schema from "@/db/schema";
import { ensureFloor, ensureTrackedEmployee, seedIfEmpty, seedWork } from "@/db/seed";

const SCHEMA_VERSION = 7;
const globalForDb = globalThis as { __officeDb?: OfficeDatabase; __officeSchema?: number };

export type OfficeDatabase = ReturnType<typeof drizzle<typeof schema>>;

function createDatabase() {
  const directory = path.join(process.cwd(), "data");
  fs.mkdirSync(directory, { recursive: true });

  const sqlite = new Database(path.join(directory, "office.db"));
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS desks (
      id TEXT PRIMARY KEY NOT NULL,
      label TEXT NOT NULL,
      computer_label TEXT NOT NULL DEFAULT '',
      x REAL NOT NULL,
      y REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY NOT NULL,
      full_name TEXT NOT NULL,
      job_title TEXT NOT NULL,
      login TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      desk_id TEXT REFERENCES desks(id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS employees_login_unique ON employees(login);
    CREATE UNIQUE INDEX IF NOT EXISTS employees_desk_unique ON employees(desk_id);

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      work_date TEXT NOT NULL,
      arrived_at INTEGER NOT NULL,
      left_at INTEGER,
      away INTEGER
    );

    CREATE UNIQUE INDEX IF NOT EXISTS attendance_employee_day ON attendance(employee_id, work_date);

    CREATE TABLE IF NOT EXISTS outings (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      work_date TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      reason TEXT NOT NULL DEFAULT 'personal',
      request_id TEXT REFERENCES requests(id)
    );

    CREATE TABLE IF NOT EXISTS positions (
      employee_id TEXT PRIMARY KEY NOT NULL REFERENCES employees(id),
      place TEXT NOT NULL,
      x REAL,
      y REAL,
      latitude REAL,
      longitude REAL,
      source TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY NOT NULL,
      client_id TEXT NOT NULL REFERENCES clients(id),
      description TEXT NOT NULL,
      status TEXT NOT NULL,
      assignee_id TEXT REFERENCES employees(id),
      due_on TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS zones (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      width REAL NOT NULL,
      height REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS floor_plan (
      id TEXT PRIMARY KEY NOT NULL,
      mime TEXT,
      image BLOB,
      updated_at INTEGER NOT NULL
    );
  `);

  const deskColumns = sqlite.prepare("PRAGMA table_info(desks)").all() as { name: string }[];
  if (!deskColumns.some((column) => column.name === "computer_label")) {
    sqlite.exec("ALTER TABLE desks ADD COLUMN computer_label TEXT NOT NULL DEFAULT ''");
  }
  ensureAttendanceAway(sqlite);
  ensureOutingReason(sqlite);

  return drizzle(sqlite, { schema });
}

function ensureAttendanceAway(sqlite: Database.Database) {
  const columns = sqlite.prepare("PRAGMA table_info(attendance)").all() as { name: string }[];
  if (columns.length > 0 && !columns.some((column) => column.name === "away")) {
    sqlite.exec("ALTER TABLE attendance ADD COLUMN away INTEGER");
  }
}

function ensureOutingReason(sqlite: Database.Database) {
  const columns = sqlite.prepare("PRAGMA table_info(outings)").all() as { name: string }[];
  if (columns.length === 0) return;
  if (!columns.some((column) => column.name === "reason")) {
    sqlite.exec("ALTER TABLE outings ADD COLUMN reason TEXT NOT NULL DEFAULT 'personal'");
  }
  if (!columns.some((column) => column.name === "request_id")) {
    sqlite.exec("ALTER TABLE outings ADD COLUMN request_id TEXT REFERENCES requests(id)");
  }
}

function ensureRuntimeTables() {
  const file = path.join(process.cwd(), "data", "office.db");
  if (!fs.existsSync(file)) return;
  const sqlite = new Database(file);
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      work_date TEXT NOT NULL,
      arrived_at INTEGER NOT NULL,
      left_at INTEGER,
      away INTEGER
    );
    CREATE UNIQUE INDEX IF NOT EXISTS attendance_employee_day ON attendance(employee_id, work_date);
    CREATE TABLE IF NOT EXISTS outings (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      work_date TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      reason TEXT NOT NULL DEFAULT 'personal',
      request_id TEXT REFERENCES requests(id)
    );
    CREATE TABLE IF NOT EXISTS positions (
      employee_id TEXT PRIMARY KEY NOT NULL REFERENCES employees(id),
      place TEXT NOT NULL,
      x REAL,
      y REAL,
      latitude REAL,
      longitude REAL,
      source TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  ensureAttendanceAway(sqlite);
  ensureOutingReason(sqlite);
  sqlite.close();
}

ensureRuntimeTables();

export async function getDb() {
  if (!globalForDb.__officeDb || globalForDb.__officeSchema !== SCHEMA_VERSION) {
    globalForDb.__officeDb = createDatabase();
    globalForDb.__officeSchema = SCHEMA_VERSION;
    await seedIfEmpty(globalForDb.__officeDb);
    seedWork(globalForDb.__officeDb);
    ensureFloor(globalForDb.__officeDb);
    await ensureTrackedEmployee(globalForDb.__officeDb);
  }
  return globalForDb.__officeDb;
}
