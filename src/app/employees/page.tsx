import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmployeeBoard } from "@/components/employee-board";
import { OfficeFrame } from "@/components/office-frame";
import { openForStaff } from "@/lib/attendance";
import { listDesks, listEmployees } from "@/lib/employees";

async function EmployeesScreen() {
  const user = await openForStaff();

  const [people, desks, t] = await Promise.all([
    listEmployees(),
    listDesks(),
    getTranslations("employees"),
  ]);

  return (
    <OfficeFrame title={t("title")} current="employees">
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
          presenceOff: t("presenceOff"),
          presenceIn: t("presenceIn"),
          presenceOut: t("presenceOut"),
          late: t("late"),
        }}
      />
    </OfficeFrame>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <EmployeesScreen />
    </Suspense>
  );
}
