"use server";

import { revalidatePath } from "next/cache";

import { createEmployee, updateEmployee, type EmployeeError } from "@/lib/employees";
import { getCurrentUser } from "@/lib/session";

export type EmployeeFormState = { error: EmployeeError } | { ok: true } | null;

async function actorRole() {
  const user = await getCurrentUser();
  return user?.role ?? null;
}

export async function addEmployee(
  _prev: EmployeeFormState,
  formData: FormData,
): Promise<EmployeeFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };

  const error = await createEmployee(role, formData);
  if (error) return { error };
  revalidatePath("/employees");
  return { ok: true };
}

export async function editEmployee(
  _prev: EmployeeFormState,
  formData: FormData,
): Promise<EmployeeFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };

  const error = await updateEmployee(role, formData);
  if (error) return { error };
  revalidatePath("/employees");
  return { ok: true };
}
