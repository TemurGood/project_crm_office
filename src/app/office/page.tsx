import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { FloorEditor } from "@/components/floor-editor";
import { OfficeFrame } from "@/components/office-frame";
import { getFloor } from "@/lib/floor";
import { zoneKinds, type ZoneKind } from "@/lib/public-types";
import { getCurrentUser } from "@/lib/session";

async function OfficeScreen() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/employees");

  const [floor, t] = await Promise.all([getFloor(), getTranslations("office")]);
  const zones = Object.fromEntries(zoneKinds.map((kind) => [kind, t(`zones.${kind}`)])) as Record<ZoneKind, string>;

  return (
    <OfficeFrame title={t("title")} current="office">
      <FloorEditor
        hasImage={floor.hasImage}
        updatedAt={floor.updatedAt}
        desks={floor.desks}
        zones={floor.zones}
        people={floor.people}
        copy={{
          upload: t("upload"),
          uploading: t("uploading"),
          fileError: t("fileError"),
          place: t("place"),
          draw: t("draw"),
          desk: t("desk"),
          computer: t("computer"),
          employee: t("employee"),
          nobody: t("nobody"),
          save: t("save"),
          saving: t("saving"),
          remove: t("remove"),
          clickHint: t("clickHint"),
          dragHint: t("dragHint"),
          generated: t("generated"),
          invalid: t("invalid"),
          taken: t("taken"),
          forbidden: t("forbidden"),
          zones,
        }}
      />
    </OfficeFrame>
  );
}

export default function OfficePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <OfficeScreen />
    </Suspense>
  );
}
