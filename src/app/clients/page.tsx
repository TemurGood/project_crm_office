import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CityMap } from "@/components/city-map";
import { OfficeFrame } from "@/components/office-frame";
import { getCurrentUser } from "@/lib/session";
import { listClients } from "@/lib/work";

async function ClientsScreen() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [clients, t] = await Promise.all([listClients(), getTranslations("clients")]);

  return (
    <OfficeFrame title={t("title")} current="clients">
      <div className="mb-6 flex items-center justify-between gap-3">
        <p className="text-sm text-ink/60">{t("lead")}</p>
        {user.role === "admin" ? (
          <Link href="/clients/new" className="rounded-full bg-persimmon px-4 py-2 text-sm text-white">
            {t("add")}
          </Link>
        ) : null}
      </div>
      <CityMap
        pins={clients.map((client) => ({
          id: client.id,
          latitude: client.latitude,
          longitude: client.longitude,
          title: client.name,
          detail: client.address,
        }))}
      />
      <ul className="mt-6 space-y-3">
        {clients.map((client) => (
          <li key={client.id} className="rounded-[1.75rem] border border-line bg-card px-5 py-4">
            <h2 className="font-display text-2xl">{client.name}</h2>
            <p className="mt-1 text-ink/75">{client.address}</p>
            <p className="mt-1 text-sm text-ink/60">{client.phone}</p>
          </li>
        ))}
      </ul>
    </OfficeFrame>
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <ClientsScreen />
    </Suspense>
  );
}
