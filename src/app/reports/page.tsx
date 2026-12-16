import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { OfficeFrame } from "@/components/office-frame";
import { ReportForm } from "@/components/report-form";
import { workDate } from "@/lib/day";
import { getCurrentUser } from "@/lib/session";

async function ReportsScreen({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  const params = await searchParams;
  const t = await getTranslations("reports");
  const today = workDate(new Date());

  return (
    <OfficeFrame title={t("title")} current="reports">
      <ReportForm
        from={`${today.slice(0, 8)}01`}
        to={today}
        error={params.error === "range" ? t("rangeError") : null}
        copy={{
          from: t("from"),
          to: t("to"),
          download: t("download"),
          lead: t("lead"),
        }}
      />
    </OfficeFrame>
  );
}

export default function ReportsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <ReportsScreen searchParams={searchParams} />
    </Suspense>
  );
}
