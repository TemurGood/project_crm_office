import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZONE = "Asia/Tashkent";
const START_MINUTES = 9 * 60;
const GRACE_MINUTES = 5;

export function loadEnvFile() {
  for (const name of [".env.local", ".env"]) {
    const envPath = path.join(ROOT, name);
    if (!fs.existsSync(envPath)) continue;
    const text = fs.readFileSync(envPath, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}

export function readToken() {
  return String(process.env.MCP_TOKEN ?? "").trim();
}

function dbFile() {
  return process.env.OFFICE_DB || path.join(ROOT, "data", "office.db");
}

function openDb() {
  const file = dbFile();
  if (!fs.existsSync(file)) {
    throw new Error("База офиса не найдена. Сначала запустите сайт, чтобы появился файл data/office.db.");
  }
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  return sqlite;
}

function parts(instant) {
  const read = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type) => read.find((part) => part.type === type)?.value ?? "";
  const hour = Number(value("hour"));
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: hour === 24 ? 0 : hour,
    minute: Number(value("minute")),
  };
}

function workDate(instant) {
  const clock = parts(instant);
  return `${clock.year}-${clock.month}-${clock.day}`;
}

function lateMinutes(instant) {
  const clock = parts(instant);
  const minutes = clock.hour * 60 + clock.minute;
  if (minutes <= START_MINUTES + GRACE_MINUTES) return 0;
  return minutes - START_MINUTES;
}

function formatClock(instant) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(instant));
}

function formatWorkDate(value) {
  const [year, month, day] = String(value).split("-");
  if (!year || !month || !day) return value;
  return `${day}.${month}.${year}`;
}

function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return value;
}

function presenceOf(row) {
  if (row.arrived_at == null || row.left_at != null) {
    return { code: "off", label: "Не на работе" };
  }
  if (row.away != null) return { code: "out", label: "Вне офиса" };
  return { code: "in", label: "В офисе" };
}

function placeOf(row, presence) {
  if (presence.code === "off") {
    return {
      shown: false,
      note: "Пока человек не на работе, текущее положение не показывается.",
    };
  }
  if (presence.code === "in") {
    if (row.place === "office" && row.x != null && row.y != null) {
      return {
        shown: true,
        where: "офис",
        planX: row.x,
        planY: row.y,
        desk: row.desk_label,
        computer: row.computer_label,
      };
    }
    return {
      shown: true,
      where: "офис",
      desk: row.desk_label,
      computer: row.computer_label,
      note: row.desk_label
        ? "Точной точки на плане пока нет, указано рабочее место."
        : "Человек в офисе, рабочее место не назначено.",
    };
  }
  if (row.place === "city" && row.latitude != null && row.longitude != null) {
    return {
      shown: true,
      where: "город",
      latitude: row.latitude,
      longitude: row.longitude,
    };
  }
  return {
    shown: true,
    where: "вне офиса",
    note: "Человек вне офиса, точка на карте ещё не записана.",
  };
}

function staffRows(db, today) {
  return db
    .prepare(
      `SELECT
         e.id,
         e.full_name,
         e.job_title,
         e.login,
         e.role,
         d.label AS desk_label,
         d.computer_label,
         a.arrived_at,
         a.left_at,
         a.away,
         p.place,
         p.x,
         p.y,
         p.latitude,
         p.longitude
       FROM employees e
       LEFT JOIN desks d ON d.id = e.desk_id
       LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date = ?
       LEFT JOIN positions p ON p.employee_id = e.id
       ORDER BY e.full_name COLLATE NOCASE`,
    )
    .all(today);
}

function publicPerson(row) {
  const presence = presenceOf(row);
  const late = row.arrived_at != null ? lateMinutes(new Date(row.arrived_at)) : 0;
  return {
    id: row.id,
    name: row.full_name,
    job: row.job_title,
    login: row.login,
    role: row.role === "admin" ? "админ" : "сотрудник",
    status: presence.label,
    late: late > 0,
    lateMinutes: late,
    arrivedAt: row.arrived_at == null ? null : formatClock(row.arrived_at),
    leftAt: row.left_at == null ? null : formatClock(row.left_at),
    desk: row.desk_label,
    computer: row.computer_label,
    location: placeOf(row, presence),
  };
}

export function listWhereabouts() {
  const db = openDb();
  try {
    const today = workDate(new Date());
    const people = staffRows(db, today).map(publicPerson);
    return { date: formatWorkDate(today), people };
  } finally {
    db.close();
  }
}

export function findEmployee(name) {
  const query = String(name ?? "").trim();
  if (query.length < 2) {
    return {
      ok: false,
      error: "Слишком короткий запрос",
      message: "Напишите хотя бы две буквы имени или логин сотрудника.",
    };
  }

  const db = openDb();
  try {
    const today = workDate(new Date());
    const needle = query.toLocaleLowerCase("ru");
    const matches = staffRows(db, today)
      .filter((row) => {
        const fullName = String(row.full_name).toLocaleLowerCase("ru");
        const login = String(row.login).toLocaleLowerCase("ru");
        return fullName.includes(needle) || login.includes(needle);
      })
      .map(publicPerson);

    if (matches.length === 0) {
      return {
        ok: false,
        error: "Сотрудник не найден",
        message: `По запросу «${query}» никого нет. Проверьте имя или логин.`,
      };
    }
    return { ok: true, count: matches.length, people: matches };
  } finally {
    db.close();
  }
}

export function listLateToday() {
  const db = openDb();
  try {
    const today = workDate(new Date());
    const late = staffRows(db, today)
      .filter((row) => row.arrived_at != null && lateMinutes(new Date(row.arrived_at)) > 0)
      .map((row) => ({
        name: row.full_name,
        job: row.job_title,
        arrivedAt: formatClock(row.arrived_at),
        lateMinutes: lateMinutes(new Date(row.arrived_at)),
        status: presenceOf(row).label,
      }));

    return {
      date: formatWorkDate(today),
      count: late.length,
      people: late,
      message: late.length === 0 ? "Сегодня опоздавших нет." : undefined,
    };
  } finally {
    db.close();
  }
}

export function attendanceSummary(fromRaw, toRaw) {
  const from = parseDay(String(fromRaw ?? "").trim());
  const to = parseDay(String(toRaw ?? "").trim());
  if (!from || !to) {
    return {
      ok: false,
      error: "Некорректный период",
      message: "Укажите даты начала и конца в виде ГГГГ-ММ-ДД, например 2026-12-01.",
    };
  }
  if (from > to) {
    return {
      ok: false,
      error: "Перевёрнутый период",
      message: "Дата начала позже даты конца. Поменяйте даты местами.",
    };
  }
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if ((end - start) / 86400000 > 366) {
    return {
      ok: false,
      error: "Слишком длинный период",
      message: "Период не должен быть длиннее 366 дней.",
    };
  }

  const db = openDb();
  try {
    const people = db
      .prepare("SELECT id, full_name FROM employees ORDER BY full_name COLLATE NOCASE")
      .all();
    const days = db
      .prepare(
        `SELECT a.employee_id, e.full_name, a.work_date, a.arrived_at, a.left_at
         FROM attendance a
         JOIN employees e ON e.id = a.employee_id
         WHERE a.work_date >= ? AND a.work_date <= ?
         ORDER BY a.work_date, e.full_name COLLATE NOCASE`,
      )
      .all(from, to);

    const summary = people.map((person) => {
      const own = days.filter((day) => day.employee_id === person.id);
      return {
        name: person.full_name,
        daysAtWork: own.length,
        lateDays: own.filter((day) => lateMinutes(new Date(day.arrived_at)) > 0).length,
        closedDays: own.filter((day) => day.left_at != null).length,
        openDays: own.filter((day) => day.left_at == null).length,
        records: own.map((day) => ({
          date: formatWorkDate(day.work_date),
          arrivedAt: formatClock(day.arrived_at),
          leftAt: day.left_at == null ? null : formatClock(day.left_at),
          lateMinutes: lateMinutes(new Date(day.arrived_at)),
        })),
      };
    });

    return {
      ok: true,
      from: formatWorkDate(from),
      to: formatWorkDate(to),
      people: summary,
    };
  } finally {
    db.close();
  }
}

function busyIds(db) {
  const rows = db
    .prepare(
      `SELECT DISTINCT assignee_id AS id
       FROM requests
       WHERE assignee_id IS NOT NULL AND status IN ('assigned', 'in_progress')`,
    )
    .all();
  return new Set(rows.map((row) => row.id));
}

function findRequests(db, query) {
  const needle = query.toLocaleLowerCase("ru");
  const rows = db
    .prepare(
      `SELECT r.id, r.description, r.status, r.assignee_id, r.due_on,
              c.name AS client_name, e.full_name AS assignee_name
       FROM requests r
       JOIN clients c ON c.id = r.client_id
       LEFT JOIN employees e ON e.id = r.assignee_id`,
    )
    .all();
  const exact = rows.filter((row) => row.id === query);
  if (exact.length > 0) return exact;
  return rows.filter((row) => {
    const client = String(row.client_name).toLocaleLowerCase("ru");
    const description = String(row.description).toLocaleLowerCase("ru");
    return client.includes(needle) || description.includes(needle);
  });
}

export function assignRequestToFreeStaff({ request, employee }) {
  const requestQuery = String(request ?? "").trim();
  const employeeQuery = String(employee ?? "").trim();
  if (requestQuery.length < 2) {
    return {
      ok: false,
      error: "Не указана заявка",
      message: "Передайте номер заявки, имя клиента или часть описания.",
    };
  }

  const db = openDb();
  try {
    const found = findRequests(db, requestQuery);
    if (found.length === 0) {
      return {
        ok: false,
        error: "Заявка не найдена",
        message: `По запросу «${requestQuery}» заявки нет. Уточните клиента или описание.`,
      };
    }
    if (found.length > 1) {
      return {
        ok: false,
        error: "Найдено несколько заявок",
        message: "Уточните заявку. Подходят: " + found.map((row) => `${row.client_name}: ${row.description}`).join("; "),
      };
    }

    const target = found[0];
    if (target.status === "done") {
      return {
        ok: false,
        error: "Заявка уже закрыта",
        message: `Заявка клиента ${target.client_name} уже выполнена, назначать её нельзя.`,
      };
    }
    if (target.assignee_id) {
      return {
        ok: false,
        error: "Заявка уже назначена",
        message: `Заявка клиента ${target.client_name} уже назначена сотруднику ${target.assignee_name}.`,
      };
    }

    const today = workDate(new Date());
    const busy = busyIds(db);
    const inOffice = staffRows(db, today).filter(
      (row) => row.role === "employee" && presenceOf(row).code === "in",
    );
    const free = inOffice.filter((row) => !busy.has(row.id));

    let chosen = null;
    if (employeeQuery) {
      const needle = employeeQuery.toLocaleLowerCase("ru");
      const named = staffRows(db, today).filter((row) => {
        const fullName = String(row.full_name).toLocaleLowerCase("ru");
        const login = String(row.login).toLocaleLowerCase("ru");
        return fullName.includes(needle) || login === needle;
      });
      if (named.length === 0) {
        return {
          ok: false,
          error: "Сотрудник не найден",
          message: `Сотрудника «${employeeQuery}» нет. Проверьте имя.`,
        };
      }
      if (named.length > 1) {
        return {
          ok: false,
          error: "Найдено несколько сотрудников",
          message: "Уточните имя: " + named.map((row) => row.full_name).join(", "),
        };
      }
      const person = named[0];
      if (person.role !== "employee") {
        return {
          ok: false,
          error: "Нельзя назначить админу",
          message: `${person.full_name} — администратор. Заявку можно дать только сотруднику.`,
        };
      }
      if (presenceOf(person).code !== "in") {
        return {
          ok: false,
          error: "Сотрудник не в офисе",
          message: `${person.full_name} сейчас не в офисе. Назначить можно только свободного сотрудника в офисе.`,
        };
      }
      if (busy.has(person.id)) {
        return {
          ok: false,
          error: "Сотрудник занят",
          message: `${person.full_name} уже ведёт другую заявку. Выберите свободного сотрудника в офисе.`,
        };
      }
      chosen = person;
    } else if (free.length === 0) {
      const busyNames = inOffice.filter((row) => busy.has(row.id)).map((row) => row.full_name);
      return {
        ok: false,
        error: "Нет свободного сотрудника",
        message:
          inOffice.length === 0
            ? "Сейчас в офисе нет сотрудников, которым можно дать заявку."
            : `В офисе есть люди, но все заняты: ${busyNames.join(", ")}.`,
      };
    } else {
      chosen = free[0];
    }

    db.prepare("UPDATE requests SET assignee_id = ?, status = 'assigned' WHERE id = ?").run(chosen.id, target.id);
    return {
      ok: true,
      request: {
        id: target.id,
        client: target.client_name,
        description: target.description,
        status: "назначена",
        dueOn: formatWorkDate(target.due_on),
      },
      employee: {
        name: chosen.full_name,
        job: chosen.job_title,
        status: "В офисе",
      },
    };
  } finally {
    db.close();
  }
}
