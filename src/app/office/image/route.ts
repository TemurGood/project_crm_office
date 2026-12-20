import { readFloorImage } from "@/lib/floor";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return new Response(null, { status: 404 });
  }

  const plan = await readFloorImage();
  if (!plan?.image || !plan.mime) {
    return new Response(null, { status: 404 });
  }

  return new Response(new Uint8Array(plan.image), {
    headers: {
      "Content-Type": plan.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function HEAD() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new Response(null, { status: 404 });
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
