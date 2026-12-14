"use server";

import { cookies } from "next/headers";

export async function setLocale(formData: FormData) {
  const locale = formData.get("locale") === "uz" ? "uz" : "ru";
  const jar = await cookies();
  jar.set("locale", locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: false,
  });
}
