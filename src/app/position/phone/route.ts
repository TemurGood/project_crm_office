import { recordPhone } from "@/lib/positions";
import { getCurrentUser } from "@/lib/session";
import { isTrackedEmployee } from "@/lib/tracked";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "login" }, { status: 401 });
  if (user.role !== "employee" || !isTrackedEmployee(user.id)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const raw = await request.text();
  if (raw.length > 2048) return Response.json({ error: "invalid" }, { status: 400 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const latitude = Number((body as { latitude?: unknown }).latitude);
  const longitude = Number((body as { longitude?: unknown }).longitude);
  const stored = await recordPhone(user.id, latitude, longitude);
  if (!stored) return Response.json({ error: "closed" }, { status: 409 });

  return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
