import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

import { parseReportRange, reportFile } from "@/lib/report-data";
import { getCurrentUser } from "@/lib/session";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const url = new URL(request.url);
  const range = parseReportRange(url.searchParams.get("from"), url.searchParams.get("to"));
  if (!range) redirect("/reports?error=range");

  const t = await getTranslations("reports");
  const file = await reportFile(range.from, range.to, {
    summarySheet: t("summarySheet"),
    daysSheet: t("daysSheet"),
    employee: t("employee"),
    days: t("days"),
    lateCount: t("lateCount"),
    officeHours: t("officeHours"),
    outsideHours: t("outsideHours"),
    date: t("date"),
    arrived: t("arrived"),
    left: t("left"),
    lateMinutes: t("lateMinutes"),
    words: { hour: t("hour"), minute: t("minute") },
  });

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="otchet-${range.from}-${range.to}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function HEAD() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  if (user.role !== "admin") return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
