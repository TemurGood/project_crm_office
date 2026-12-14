import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LocaleSwitch } from "@/components/locale-switch";
import { LoginView } from "@/components/login-view";
import { getCurrentUser } from "@/lib/session";

async function LoginScreen() {
  const user = await getCurrentUser();
  if (user) redirect("/employees");

  const t = await getTranslations("login");

  return (
    <div className="min-h-full">
      <div className="absolute top-6 right-6 z-20">
        <LocaleSwitch />
      </div>
      <LoginView
        copy={{
          kicker: t("kicker"),
          title: t("title"),
          lead: t("lead"),
          login: t("login"),
          password: t("password"),
          submit: t("submit"),
          pending: t("pending"),
          error: t("error"),
        }}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <LoginScreen />
    </Suspense>
  );
}
