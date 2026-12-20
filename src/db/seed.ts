import "server-only";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

import type { OfficeDatabase } from "@/db";
import { clients, desks, employees, floorPlan, requests, zones } from "@/db/schema";
import { TRACKED_EMPLOYEE_ID, TRACKED_LOGIN } from "@/lib/tracked";

const PLACES = [
  { id: "desk-1", label: "1", x: 18, y: 22 },
  { id: "desk-2", label: "2", x: 42, y: 22 },
  { id: "desk-3", label: "3", x: 66, y: 22 },
  { id: "desk-4", label: "4", x: 18, y: 58 },
  { id: "desk-5", label: "5", x: 42, y: 58 },
  { id: "desk-6", label: "6", x: 66, y: 58 },
  { id: "desk-7", label: "7", x: 84, y: 40 },
  { id: "desk-8", label: "8", x: 84, y: 72 },
] as const;

const PEOPLE = [
  {
    id: "emp-karim",
    fullName: "Карим Юлдашев",
    jobTitle: "Руководитель",
    login: "karim",
    role: "admin" as const,
    deskId: "desk-1",
  },
  {
    id: "emp-malika",
    fullName: "Малика Рахимова",
    jobTitle: "Дизайнер",
    login: "malika",
    role: "employee" as const,
    deskId: "desk-2",
  },
  {
    id: "emp-nilufar",
    fullName: "Нилуфар Каримова",
    jobTitle: "Верстальщик",
    login: "nilufar",
    role: "employee" as const,
    deskId: "desk-3",
  },
  {
    id: "emp-jasur",
    fullName: "Жасур Алиев",
    jobTitle: "Разработчик",
    login: "jasur",
    role: "employee" as const,
    deskId: "desk-4",
  },
  {
    id: "emp-bekhzod",
    fullName: "Бехзод Саидов",
    jobTitle: "Менеджер",
    login: "bekhzod",
    role: "employee" as const,
    deskId: "desk-5",
  },
  {
    id: "emp-dilnoza",
    fullName: "Дилноза Умарова",
    jobTitle: "Тестировщик",
    login: "dilnoza",
    role: "employee" as const,
    deskId: "desk-6",
  },
  {
    id: TRACKED_EMPLOYEE_ID,
    fullName: "Сабина Юсупова",
    jobTitle: "Менеджер заявок",
    login: TRACKED_LOGIN,
    role: "employee" as const,
    deskId: "desk-7",
  },
];

export async function seedIfEmpty(db: OfficeDatabase) {
  const [existing] = await db.select({ id: employees.id }).from(employees).limit(1);
  if (existing) return;

  const adminPassword = process.env.ADMIN_PASSWORD;
  const employeePassword = process.env.EMPLOYEE_PASSWORD;
  if (!adminPassword || !employeePassword) {
    throw new Error("Set ADMIN_PASSWORD and EMPLOYEE_PASSWORD in .env.local");
  }

  const adminHash = await bcrypt.hash(adminPassword, 12);
  const employeeHash = await bcrypt.hash(employeePassword, 12);

  await db.transaction(async (tx) => {
    await tx.insert(desks).values([...PLACES]);
    await tx.insert(employees).values(
      PEOPLE.map((person) => ({
        ...person,
        passwordHash: person.role === "admin" ? adminHash : employeeHash,
      })),
    );
  });
}

const TASHKENT_CLIENTS = [
  {
    id: "client-nonvoy",
    name: "Нонвой",
    phone: "+998 90 100 20 01",
    address: "Ташкент, проспект Навои, 18",
    latitude: 41.3112,
    longitude: 69.2796,
  },
  {
    id: "client-sayil",
    name: "Сайил",
    phone: "+998 90 100 20 02",
    address: "Ташкент, Чорсу, ряд 4",
    latitude: 41.3266,
    longitude: 69.235,
  },
  {
    id: "client-bolajon",
    name: "Болажон",
    phone: "+998 90 100 20 03",
    address: "Ташкент, Юнусабад, 4-квартал, 7",
    latitude: 41.3635,
    longitude: 69.2874,
  },
  {
    id: "client-tish",
    name: "Тиш",
    phone: "+998 90 100 20 04",
    address: "Ташкент, массив Мирзо-Улугбек, 12",
    latitude: 41.3394,
    longitude: 69.3331,
  },
  {
    id: "client-chilonzor",
    name: "Чиланзар кофе",
    phone: "+998 90 100 20 05",
    address: "Ташкент, Чиланзар, 19-квартал, 3",
    latitude: 41.2762,
    longitude: 69.2044,
  },
] as const;

const TASHKENT_REQUESTS = [
  {
    id: "request-nonvoy-site",
    clientId: "client-nonvoy",
    description: "Сделать сайт пекарни: меню, адрес и заказ с доставкой",
    status: "new" as const,
    assigneeId: null,
    dueOn: "2026-12-28",
  },
  {
    id: "request-sayil-logo",
    clientId: "client-sayil",
    description: "Нарисовать логотип и эскиз вывески для ряда на Чорсу",
    status: "assigned" as const,
    assigneeId: "emp-malika",
    dueOn: "2026-12-22",
  },
  {
    id: "request-bolajon-landing",
    clientId: "client-bolajon",
    description: "Собрать лендинг записи детей на кружки",
    status: "in_progress" as const,
    assigneeId: "emp-jasur",
    dueOn: "2026-12-20",
  },
  {
    id: "request-tish-page",
    clientId: "client-tish",
    description: "Обновить страницу услуг и прайс стоматологии",
    status: "done" as const,
    assigneeId: "emp-nilufar",
    dueOn: "2026-12-10",
  },
  {
    id: "request-chilonzor-booking",
    clientId: "client-chilonzor",
    description: "Подключить форму брони столика на сайте кафе",
    status: "assigned" as const,
    assigneeId: "emp-bekhzod",
    dueOn: "2026-12-30",
  },
] as const;

const TRACKED_PERSON = {
  id: TRACKED_EMPLOYEE_ID,
  fullName: "Сабина Юсупова",
  jobTitle: "Менеджер заявок",
  login: TRACKED_LOGIN,
  role: "employee" as const,
};

export async function ensureTrackedEmployee(db: OfficeDatabase) {
  const [existing] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.id, TRACKED_EMPLOYEE_ID))
    .limit(1);
  if (existing) {
    await assignTrackedRequest(db);
    return;
  }

  const [loginTaken] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.login, TRACKED_LOGIN))
    .limit(1);
  if (loginTaken) return;

  const employeePassword = process.env.EMPLOYEE_PASSWORD;
  const [sample] = await db
    .select({ passwordHash: employees.passwordHash })
    .from(employees)
    .where(eq(employees.role, "employee"))
    .limit(1);
  const passwordHash = employeePassword
    ? await bcrypt.hash(employeePassword, 12)
    : sample?.passwordHash;
  if (!passwordHash) return;

  let deskId: string | undefined;
  for (const id of ["desk-7", "desk-8"]) {
    const [desk] = await db.select({ id: desks.id }).from(desks).where(eq(desks.id, id)).limit(1);
    const [holder] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.deskId, id))
      .limit(1);
    if (desk && !holder) {
      deskId = id;
      break;
    }
  }

  await db.insert(employees).values({
    ...TRACKED_PERSON,
    passwordHash,
    deskId: deskId ?? null,
  });
  await assignTrackedRequest(db);
}

async function assignTrackedRequest(db: OfficeDatabase) {
  const own = (
    await db
      .select({ id: requests.id, status: requests.status })
      .from(requests)
      .where(eq(requests.assigneeId, TRACKED_EMPLOYEE_ID))
  ).some((row) => row.status !== "done");
  if (own) return;

  const [request] = await db
    .select({ id: requests.id, assigneeId: requests.assigneeId, status: requests.status })
    .from(requests)
    .where(eq(requests.id, "request-nonvoy-site"))
    .limit(1);
  if (!request || request.status === "done" || request.assigneeId) return;
  await db
    .update(requests)
    .set({ assigneeId: TRACKED_EMPLOYEE_ID, status: "assigned" })
    .where(eq(requests.id, request.id));
}

function randomBetween(seed: { value: number }) {
  seed.value = (seed.value * 1664525 + 1013904223) % 4294967296;
  return seed.value / 4294967296;
}

export async function ensureFloor(db: OfficeDatabase) {
  const [ready] = await db.select({ id: floorPlan.id }).from(floorPlan).limit(1);
  if (ready) return;

  const seed = { value: Date.now() % 4294967296 };
  const jitter = (base: number, spread: number) => {
    const next = base + (randomBetween(seed) - 0.5) * spread;
    return Math.round(Math.min(96, Math.max(4, next)) * 10) / 10;
  };

  const zoneRows = [
    { id: "zone-server", kind: "server" as const, x: jitter(4, 2), y: jitter(5, 2), width: 16, height: 16 },
    { id: "zone-lounge", kind: "lounge" as const, x: jitter(24, 2), y: jitter(5, 2), width: 20, height: 18 },
    { id: "zone-meeting", kind: "meeting" as const, x: jitter(68, 3), y: jitter(5, 2), width: 26, height: 26 },
    { id: "zone-kitchen", kind: "kitchen" as const, x: jitter(4, 2), y: jitter(40, 3), width: 22, height: 24 },
    { id: "zone-reception", kind: "reception" as const, x: jitter(4, 2), y: jitter(72, 2), width: 26, height: 22 },
    { id: "zone-restroom", kind: "restroom" as const, x: jitter(74, 2), y: jitter(74, 2), width: 20, height: 20 },
  ];

  const spots = [
    [34, 42],
    [50, 42],
    [66, 42],
    [82, 42],
    [34, 58],
    [50, 58],
    [66, 58],
    [82, 58],
    [42, 74],
    [58, 74],
    [50, 28],
  ];

  await db.transaction(async (tx) => {
    for (const [index, [x, y]] of spots.entries()) {
      const number = index + 1;
      const desk = {
        id: `desk-${number}`,
        label: String(number),
        computerLabel: `ПК-${String(number).padStart(2, "0")}`,
        x: jitter(x, 2.4),
        y: jitter(y, 2.4),
      };
      const [existing] = await tx.select({ id: desks.id }).from(desks).where(eq(desks.id, desk.id)).limit(1);
      if (existing) {
        await tx
          .update(desks)
          .set({
            label: desk.label,
            computerLabel: desk.computerLabel,
            x: desk.x,
            y: desk.y,
          })
          .where(eq(desks.id, desk.id));
      } else {
        await tx.insert(desks).values(desk);
      }
    }
    await tx.insert(zones).values(zoneRows);
    await tx.insert(floorPlan).values({ id: "main", mime: null, image: null, updatedAt: Date.now() });
  });
}

export async function seedWork(db: OfficeDatabase) {
  const [existing] = await db.select({ id: clients.id }).from(clients).limit(1);
  if (existing) return;

  await db.transaction(async (tx) => {
    await tx.insert(clients).values([...TASHKENT_CLIENTS]);
    await tx.insert(requests).values([...TASHKENT_REQUESTS]);
  });
}
