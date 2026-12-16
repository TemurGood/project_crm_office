"use server";

import { revalidatePath } from "next/cache";

import { removeDesk, removeZone, saveDesk, saveFloorImage, saveZone, moveDesk, type FloorError } from "@/lib/floor";
import { getCurrentUser } from "@/lib/session";

export type FloorFormState = { error: FloorError } | null;

async function actorRole() {
  const user = await getCurrentUser();
  return user?.role ?? null;
}

function refresh() {
  revalidatePath("/office");
  revalidatePath("/employees");
}

export async function uploadPlan(_prev: FloorFormState, formData: FormData): Promise<FloorFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };
  const file = formData.get("image");
  if (!(file instanceof File)) return { error: "file" };
  const error = await saveFloorImage(role, file);
  if (error) return { error };
  refresh();
  return null;
}

export async function placeDesk(_prev: FloorFormState, formData: FormData): Promise<FloorFormState> {
  const role = await actorRole();
  if (role !== "admin") return { error: "forbidden" };
  const error = await saveDesk(role, formData);
  if (error) return { error };
  refresh();
  return null;
}

export async function shiftDesk(formData: FormData) {
  const role = await actorRole();
  if (role !== "admin") return;
  const error = await moveDesk(role, formData);
  if (error) return;
  refresh();
}

export async function deleteDesk(formData: FormData) {
  const role = await actorRole();
  if (role !== "admin") return;
  await removeDesk(role, formData);
  refresh();
}

export async function drawZone(formData: FormData) {
  const role = await actorRole();
  if (role !== "admin") return;
  await saveZone(role, formData);
  refresh();
}

export async function deleteZone(formData: FormData) {
  const role = await actorRole();
  if (role !== "admin") return;
  await removeZone(role, formData);
  refresh();
}
