import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CityLiveMap } from "@/components/city-live-map";
import { OfficeFrame } from "@/components/office-frame";
import { openForStaff } from "@/lib/attendance";
import { cityLive } from "@/lib/city-live";

async function MapScreen() {
  await openForStaff();
  const [live, t] = await Promise.all([cityLive(), getTranslations("cityMap")]);

  return (
    <OfficeFrame title={t("title")} current="map">
      <p className="mb-4 text-sm text-ink/60">{t("lead")}</p>
      <CityLiveMap
        initial={live}
        copy={{
          empty: t("empty"),
          office: t("office"),
          request: t("request"),
          leftAt: t("leftAt"),
          inOffice: t("inOffice"),
          lastPoint: t("lastPoint"),
          fieldRequest: t("fieldRequest"),
          reasons: {
            lunch: t("lunch"),
            field: t("field"),
            personal: t("personal"),
          },
        }}
      />
    </OfficeFrame>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <MapScreen />
    </Suspense>
  );
}
