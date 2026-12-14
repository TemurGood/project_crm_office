import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { logout } from "@/actions/auth";
import { EmployeeBoard } from "@/components/employee-board";
import { LocaleSwitch } from "@/components/locale-switch";
import { listDesks, listEmployees } from "@/lib/employees";
import { getCurrentUser } from "@/lib/session";

async function EmployeesScreen() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [people, desks, t] = await Promise.all([
    listEmployees(),
    listDesks(),
    getTranslations("employees"),
  ]);

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-5 py-8 sm:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm tracking-[0.18em] text-moss uppercase">Офис-CRM</p>
          <h1 className="font-display mt-2 text-4xl sm:text-5xl">{t("title")}</h1>
          <p className="mt-2 text-sm text-ink/60">
            {t("signedIn")} {user.fullName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <LocaleSwitch />
          <form action={logout}>
            <button type="submit" className="rounded-full border border-line px-4 py-2 text-sm">
              {t("logout")}
            </button>
          </form>
        </div>
      </header>
      <EmployeeBoard
        people={people}
        desks={desks}
        isAdmin={user.role === "admin"}
        copy={{
          name: t("name"),
          job: t("job"),
          login: t("login"),
          desk: t("desk"),
          roleAdmin: t("roleAdmin"),
          roleEmployee: t("roleEmployee"),
          add: t("add"),
          edit: t("edit"),
          save: t("save"),
          saving: t("saving"),
          cancel: t("cancel"),
          password: t("password"),
          passwordHint: t("passwordHint"),
          passwordCreate: t("passwordCreate"),
          noDesk: t("noDesk"),
          deskPrefix: t("deskPrefix"),
          occupied: t("occupied"),
          deskTaken: t("deskTaken"),
          loginTaken: t("loginTaken"),
          invalid: t("invalid"),
          forbidden: t("forbidden"),
        }}
      />
    </main>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <EmployeesScreen />
    </Suspense>
  );
}
