import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AdminMissing, EmployeeDay } from "@/components/day-board";
import { OfficeFrame } from "@/components/office-frame";
import { OfficeMiniMap } from "@/components/office-mini-map";
import { fieldRequests, missingAfterGrace, ownDesk, todayFor } from "@/lib/attendance";
import { formatClock } from "@/lib/day";
import { officeLive } from "@/lib/office-live";
import { zoneKinds, type ZoneKind } from "@/lib/public-types";
import { getCurrentUser } from "@/lib/session";

async function HomeScreen() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const t = await getTranslations("attendance");
  const desks = await getTranslations("employees");
  const copy = {
    arrive: t("arrive"),
    finish: t("finish"),
    yourDesk: t("yourDesk"),
    noDesk: t("noDesk"),
    computer: t("computer"),
    arrived: t("arrived"),
    left: t("left"),
    late: t("late"),
    onTime: t("onTime"),
    closed: t("closed"),
    hint: t("hint"),
    missingTitle: t("missingTitle"),
    missingEmpty: t("missingEmpty"),
    tooEarly: t("tooEarly"),
    deskPrefix: desks("deskPrefix"),
    lunch: t("lunch"),
    field: t("field"),
    personal: t("personal"),
    leave: t("leave"),
    returnOffice: t("returnOffice"),
    pickRequest: t("pickRequest"),
    noField: t("noField"),
    outside: t("outside"),
  };

  if (user.role === "admin") {
    const office = await getTranslations("office");
    const [report, live] = await Promise.all([missingAfterGrace(), officeLive()]);
    const zones = Object.fromEntries(zoneKinds.map((kind) => [kind, office(`zones.${kind}`)])) as Record<
      ZoneKind,
      string
    >;
    return (
      <OfficeFrame title={t("title")} current="home">
        <OfficeMiniMap
          initial={live}
          copy={{
            title: t("mapTitle"),
            empty: t("mapEmpty"),
            deskPrefix: desks("deskPrefix"),
            computer: t("computer"),
            noSpot: t("mapNoSpot"),
            lastMark: t("mapLastMark"),
            generated: office("generated"),
            zones,
          }}
        />
        <AdminMissing report={report} copy={copy} />
      </OfficeFrame>
    );
  }

  const [day, desk, assigned] = await Promise.all([todayFor(user.id), ownDesk(user.deskId), fieldRequests(user.id)]);
  const phase = !day ? "waiting" : day.leftAt != null ? "done" : day.away != null ? "away" : "here";

  return (
    <OfficeFrame title={t("title")} current="home">
      <EmployeeDay
        copy={copy}
        day={{
          phase,
          deskLabel: desk?.label ?? null,
          computerLabel: desk?.computerLabel || null,
          arrived: day ? formatClock(day.arrivedAt) : null,
          left: day?.leftAt ? formatClock(day.leftAt) : null,
          late: day?.late ?? false,
          reason: day?.reason ?? null,
          requests: assigned,
        }}
      />
    </OfficeFrame>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <HomeScreen />
    </Suspense>
  );
}
