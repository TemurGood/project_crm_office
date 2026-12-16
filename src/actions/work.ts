"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  assignRequest,
  createClient,
  createRequest,
  updateRequestStatus,
  type WorkError,
} from "@/lib/work";
import { getCurrentUser } from "@/lib/session";

export type WorkFormState = { error: WorkError } | null;

async function actorRole() {
  const user = await getCurrentUser();
  return user?.role ?? null;
}

export async function addClient(_prev: WorkFormState, formData: FormData): Promise<WorkFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };
  const error = await createClient(role, formData);
  if (error) return { error };
  revalidatePath("/clients");
  redirect("/clients");
}

export async function addRequest(_prev: WorkFormState, formData: FormData): Promise<WorkFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };
  const error = await createRequest(role, formData);
  if (error) return { error };
  revalidatePath("/requests");
  redirect("/requests");
}

export async function setAssignee(_prev: WorkFormState, formData: FormData): Promise<WorkFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };
  const error = await assignRequest(role, formData);
  if (error) return { error };
  revalidatePath("/requests");
  return null;
}

export async function setRequestStatus(_prev: WorkFormState, formData: FormData): Promise<WorkFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };
  const error = await updateRequestStatus(role, formData);
  if (error) return { error };
  revalidatePath("/requests");
  return null;
}
