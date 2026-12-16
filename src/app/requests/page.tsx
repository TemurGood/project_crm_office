import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { OfficeFrame } from "@/components/office-frame";
import { RequestBoard } from "@/components/request-board";
import { requestStatuses } from "@/lib/public-types";
import { getCurrentUser } from "@/lib/session";
import { listPeople, listRequests, parseStatus } from "@/lib/work";

async function RequestsScreen({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const status = parseStatus(params.status);
  const [items, people, t] = await Promise.all([
    listRequests(status),
    listPeople(),
    getTranslations("requests"),
  ]);

  const filters: { href: string; label: string; active: boolean }[] = [
    { href: "/requests", label: t("all"), active: !status },
    ...requestStatuses.map((item) => ({
      href: `/requests?status=${item}`,
      label: t(`statuses.${item}`),
      active: status === item,
    })),
  ];

  return (
    <OfficeFrame title={t("title")} current="requests">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Link
              key={filter.href}
              href={filter.href}
              className={`rounded-full px-3 py-1.5 text-sm ${
                filter.active ? "bg-moss text-paper" : "border border-line text-ink/70"
              }`}
            >
              {filter.label}
            </Link>
          ))}
        </div>
        {user.role === "admin" ? (
          <Link href="/requests/new" className="rounded-full bg-persimmon px-4 py-2 text-sm text-white">
            {t("add")}
          </Link>
        ) : null}
      </div>
      <RequestBoard
        items={items}
        people={people}
        isAdmin={user.role === "admin"}
        copy={{
          client: t("client"),
          description: t("description"),
          due: t("due"),
          assignee: t("assignee"),
          nobody: t("nobody"),
          assign: t("assign"),
          saving: t("saving"),
          status: t("status"),
          empty: t("empty"),
          invalid: t("invalid"),
          forbidden: t("forbidden"),
          needsAssignee: t("needsAssignee"),
          statuses: {
            new: t("statuses.new"),
            assigned: t("statuses.assigned"),
            in_progress: t("statuses.in_progress"),
            done: t("statuses.done"),
          },
        }}
      />
    </OfficeFrame>
  );
}

export default function RequestsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <RequestsScreen searchParams={searchParams} />
    </Suspense>
  );
}
