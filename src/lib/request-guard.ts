import "server-only";

import { headers } from "next/headers";

export async function requestHost() {
  const jar = await headers();
  return jar.get("x-forwarded-host")?.split(",")[0]?.trim() || jar.get("host") || "";
}

export async function requestIp() {
  const jar = await headers();
  return jar.get("x-forwarded-for")?.split(",")[0]?.trim() || jar.get("x-real-ip") || "local";
}

export async function requestIsHttps() {
  const jar = await headers();
  const proto = jar.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return proto === "https";
}

export async function sameOriginRequest() {
  const jar = await headers();
  const origin = jar.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (await requestHost());
  } catch {
    return false;
  }
}
