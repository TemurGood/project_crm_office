import { getLocale } from "next-intl/server";

import { setLocale } from "@/actions/locale";

export async function LocaleSwitch() {
  const locale = await getLocale();

  return (
    <form action={setLocale} className="flex rounded-full bg-white/70 p-1 text-sm">
      <button
        type="submit"
        name="locale"
        value="ru"
        aria-pressed={locale === "ru"}
        className={`rounded-full px-3 py-1 ${locale === "ru" ? "bg-moss-deep text-paper" : "text-ink/70"}`}
      >
        Русский
      </button>
      <button
        type="submit"
        name="locale"
        value="uz"
        aria-pressed={locale === "uz"}
        className={`rounded-full px-3 py-1 ${locale === "uz" ? "bg-moss-deep text-paper" : "text-ink/70"}`}
      >
        Oʻzbekcha
      </button>
    </form>
  );
}
