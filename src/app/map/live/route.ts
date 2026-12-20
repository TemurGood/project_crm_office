import { todayFor } from "@/lib/attendance";
import { cityLive } from "@/lib/city-live";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "login" }, { status: 401 });
  if (user.role === "employee") {
    const day = await todayFor(user.id);
    if (!day) return Response.json({ error: "forbidden" }, { status: 403 });
  }

  return Response.json(await cityLive(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
