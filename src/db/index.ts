import "server-only";

import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import pg, { Pool } from "pg";

pg.types.setTypeParser(20, (value) => Number(value));

import * as schema from "@/db/schema";
import { ensureFloor, ensureTrackedEmployee, seedIfEmpty, seedWork } from "@/db/seed";

const SCHEMA_VERSION = 8;
const globalForDb = globalThis as {
  __officePool?: Pool;
  __officeDb?: OfficeDatabase;
  __officeSchema?: number;
  __officeReady?: Promise<OfficeDatabase>;
};

export type OfficeDatabase = ReturnType<typeof drizzle<typeof schema>>;

function connectionString() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("Set DATABASE_URL in .env.local");
  return url;
}

function getPool() {
  if (!globalForDb.__officePool) {
    const pool = new Pool({ connectionString: connectionString() });
    pool.on("error", (error) => console.error("Postgres pool error:", error.message));
    attachDatabasePool(pool);
    globalForDb.__officePool = pool;
  }
  return globalForDb.__officePool;
}

async function ensureSchema(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS desks (
      id TEXT PRIMARY KEY NOT NULL,
      label TEXT NOT NULL,
      computer_label TEXT NOT NULL DEFAULT '',
      x DOUBLE PRECISION NOT NULL,
      y DOUBLE PRECISION NOT NULL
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

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY NOT NULL,
      client_id TEXT NOT NULL REFERENCES clients(id),
      description TEXT NOT NULL,
      status TEXT NOT NULL,
      assignee_id TEXT REFERENCES employees(id),
      due_on TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      work_date TEXT NOT NULL,
      arrived_at BIGINT NOT NULL,
      left_at BIGINT,
      away BIGINT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS attendance_employee_day ON attendance(employee_id, work_date);

    CREATE TABLE IF NOT EXISTS outings (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      work_date TEXT NOT NULL,
      started_at BIGINT NOT NULL,
      ended_at BIGINT,
      reason TEXT NOT NULL DEFAULT 'personal',
      request_id TEXT REFERENCES requests(id)
    );

    CREATE TABLE IF NOT EXISTS positions (
      employee_id TEXT PRIMARY KEY NOT NULL REFERENCES employees(id),
      place TEXT NOT NULL,
      x DOUBLE PRECISION,
      y DOUBLE PRECISION,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      source TEXT NOT NULL,
      updated_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY NOT NULL,
      employee_id TEXT NOT NULL REFERENCES employees(id),
      expires_at BIGINT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS zones (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL,
      x DOUBLE PRECISION NOT NULL,
      y DOUBLE PRECISION NOT NULL,
      width DOUBLE PRECISION NOT NULL,
      height DOUBLE PRECISION NOT NULL
    );

    CREATE TABLE IF NOT EXISTS floor_plan (
      id TEXT PRIMARY KEY NOT NULL,
      mime TEXT,
      image BYTEA,
      updated_at BIGINT NOT NULL
    );
  `);
}

async function openDatabase() {
  const pool = getPool();
  await ensureSchema(pool);
  const db = drizzle(pool, { schema });
  await seedIfEmpty(db);
  await seedWork(db);
  await ensureFloor(db);
  await ensureTrackedEmployee(db);
  return db;
}

export async function getDb() {
  if (globalForDb.__officeDb && globalForDb.__officeSchema === SCHEMA_VERSION) {
    return globalForDb.__officeDb;
  }
  if (!globalForDb.__officeReady) {
    globalForDb.__officeReady = openDatabase().then((db) => {
      globalForDb.__officeDb = db;
      globalForDb.__officeSchema = SCHEMA_VERSION;
      return db;
    });
  }
  return globalForDb.__officeReady;
}
