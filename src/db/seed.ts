import "server-only";

import bcrypt from "bcryptjs";

import type { OfficeDatabase } from "@/db";
import { desks, employees } from "@/db/schema";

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
