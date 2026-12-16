import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ClientForm } from "@/components/client-form";
import { OfficeFrame } from "@/components/office-frame";
import { getCurrentUser } from "@/lib/session";

async function NewClientScreen() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/clients");

  const t = await getTranslations("clients");

  return (
    <OfficeFrame title={t("add")} current="clients">
      <Link href="/clients" className="mb-6 inline-block text-sm text-moss">
        {t("back")}
      </Link>
      <ClientForm
        copy={{
          name: t("name"),
          phone: t("phone"),
          address: t("address"),
          mapHint: t("mapHint"),
          save: t("save"),
          saving: t("saving"),
          invalid: t("invalid"),
          forbidden: t("forbidden"),
        }}
      />
    </OfficeFrame>
  );
}

export default function NewClientPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <NewClientScreen />
    </Suspense>
  );
}
