import "server-only";

import bcrypt from "bcryptjs";

import type { OfficeDatabase } from "@/db";
import { clients, desks, employees, requests } from "@/db/schema";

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
];

export async function seedIfEmpty(db: OfficeDatabase) {
  const existing = db.select({ id: employees.id }).from(employees).get();
  if (existing) return;

  const adminPassword = process.env.ADMIN_PASSWORD;
  const employeePassword = process.env.EMPLOYEE_PASSWORD;
  if (!adminPassword || !employeePassword) {
    throw new Error("Set ADMIN_PASSWORD and EMPLOYEE_PASSWORD in .env.local");
  }

  const adminHash = await bcrypt.hash(adminPassword, 12);
  const employeeHash = await bcrypt.hash(employeePassword, 12);

  db.transaction((tx) => {
    tx.insert(desks).values([...PLACES]).run();
    tx.insert(employees)
      .values(
        PEOPLE.map((person) => ({
          ...person,
          passwordHash: person.role === "admin" ? adminHash : employeeHash,
        })),
      )
      .run();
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

export function seedWork(db: OfficeDatabase) {
  const existing = db.select({ id: clients.id }).from(clients).get();
  if (existing) return;

  db.transaction((tx) => {
    tx.insert(clients).values([...TASHKENT_CLIENTS]).run();
    tx.insert(requests).values([...TASHKENT_REQUESTS]).run();
  });
}
