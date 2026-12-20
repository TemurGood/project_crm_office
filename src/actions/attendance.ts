"use server";

import { revalidatePath } from "next/cache";

import { leaveOffice, markArrived, markLeft, returnOffice } from "@/lib/attendance";
import { getCurrentUser } from "@/lib/session";

function refresh() {
  revalidatePath("/");
  revalidatePath("/employees");
  revalidatePath("/map");
  revalidatePath("/office");
}

export async function markArrival() {
  const user = await getCurrentUser();
  if (!user || user.role !== "employee") return;
  await markArrived(user.id);
  refresh();
}

export async function finishWork() {
  const user = await getCurrentUser();
  if (!user || user.role !== "employee") return;
  await markLeft(user.id);
  refresh();
}

export async function markLeave(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role !== "employee") return;
  await leaveOffice(user.id, String(formData.get("reason") ?? ""), String(formData.get("requestId") ?? ""));
  refresh();
}

export async function markReturn() {
  const user = await getCurrentUser();
  if (!user || user.role !== "employee") return;
  await returnOffice(user.id);
  refresh();
}
