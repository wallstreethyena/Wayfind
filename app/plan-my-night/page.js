import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Client from "./client";
import { planMyNightEnabled } from "../../lib/planMyNightFlag.js";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Plan my night | Wayfind",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }) {
  const sp = (await searchParams) || {};
  const h = await headers();
  const host = String(h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim().split(":")[0];
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === "string") q.set(key, value);
  }
  if (!planMyNightEnabled({ env: process.env, search: "?" + q.toString(), hostname: host })) notFound();
  return (
    <Client
      city={typeof sp.city === "string" ? sp.city : ""}
      start={typeof sp.start === "string" ? sp.start : ""}
    />
  );
}
