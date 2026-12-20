import { officeLive } from "@/lib/office-live";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "login" }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });

  return Response.json(await officeLive(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
