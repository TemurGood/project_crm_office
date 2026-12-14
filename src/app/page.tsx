import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/session";

async function Gate() {
  const user = await getCurrentUser();
  redirect(user ? "/employees" : "/login");
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}
