import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";

import { finishWork } from "@/actions/attendance";
import { logout } from "@/actions/auth";
import { LocaleSwitch } from "@/components/locale-switch";
import { PhoneTracker } from "@/components/phone-tracker";
import { todayFor } from "@/lib/attendance";
import { getCurrentUser } from "@/lib/session";
import { isTrackedEmployee } from "@/lib/tracked";

const LINKS = [
  { href: "/", key: "home" },
  { href: "/employees", key: "employees" },
  { href: "/clients", key: "clients" },
  { href: "/requests", key: "requests" },
  { href: "/office", key: "office" },
  { href: "/map", key: "map" },
  { href: "/reports", key: "reports" },
] as const;

export async function OfficeFrame({
  title,
  current,
  children,
}: {
  title: string;
  current: (typeof LINKS)[number]["key"];
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [nav, people, dayLabel, gps, day] = await Promise.all([
    getTranslations("nav"),
    getTranslations("employees"),
    getTranslations("attendance"),
    getTranslations("gps"),
    user.role === "employee" ? todayFor(user.id) : Promise.resolve(null),
  ]);
  const canFinish = user.role === "employee" && day != null && day.leftAt == null;
  const waiting = user.role === "employee" && day == null;
  const trackPhone = isTrackedEmployee(user.id) && canFinish;

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-5 py-8 sm:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm tracking-[0.18em] text-moss uppercase">Офис-CRM</p>
          <h1 className="font-display mt-2 text-4xl sm:text-5xl">{title}</h1>
          <p className="mt-2 text-sm text-ink/60">
            {people("signedIn")} {user.fullName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <LocaleSwitch />
          {canFinish ? (
            <form action={finishWork}>
              <button type="submit" className="rounded-full bg-persimmon px-4 py-2 text-sm text-white">
                {dayLabel("finish")}
              </button>
            </form>
          ) : null}
          <form action={logout}>
            <button type="submit" className="rounded-full border border-line px-4 py-2 text-sm">
              {people("logout")}
            </button>
          </form>
        </div>
      </header>
      <nav className="mb-8 flex flex-wrap gap-2">
        {LINKS.filter((link) => {
          if (waiting && link.key !== "home") return false;
          if (link.key === "map" && user.role === "employee" && day?.leftAt != null) return false;
          if ((link.key === "office" || link.key === "reports") && user.role !== "admin") return false;
          return true;
        }).map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current === link.key ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm ${
              current === link.key ? "bg-moss-deep text-paper" : "border border-line text-ink/75"
            }`}
          >
            {nav(link.key)}
          </Link>
        ))}
      </nav>
      {trackPhone ? (
        <PhoneTracker
          copy={{
            sharing: gps("sharing"),
            waiting: gps("waiting"),
            denied: gps("denied"),
            unavailable: gps("unavailable"),
            allow: gps("allow"),
          }}
        />
      ) : null}
      {children}
    </main>
  );
}
