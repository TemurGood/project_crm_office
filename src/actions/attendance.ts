"use server";

import { revalidatePath } from "next/cache";

import { markArrived, markLeft } from "@/lib/attendance";
import { getCurrentUser } from "@/lib/session";

function refresh() {
  revalidatePath("/");
  revalidatePath("/employees");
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
