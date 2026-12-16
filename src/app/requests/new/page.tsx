import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { OfficeFrame } from "@/components/office-frame";
import { RequestForm } from "@/components/request-form";
import { getCurrentUser } from "@/lib/session";
import { listClients, listPeople } from "@/lib/work";

async function NewRequestScreen() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/requests");

  const [clients, people, t] = await Promise.all([
    listClients(),
    listPeople(),
    getTranslations("requests"),
  ]);

  return (
    <OfficeFrame title={t("add")} current="requests">
      <Link href="/requests" className="mb-6 inline-block text-sm text-moss">
        {t("back")}
      </Link>
      <RequestForm
        clients={clients}
        people={people}
        copy={{
          client: t("client"),
          description: t("description"),
          due: t("due"),
          assignee: t("assignee"),
          nobody: t("nobody"),
          save: t("save"),
          saving: t("saving"),
          invalid: t("invalid"),
          forbidden: t("forbidden"),
        }}
      />
    </OfficeFrame>
  );
}

export default function NewRequestPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <NewRequestScreen />
    </Suspense>
  );
}
