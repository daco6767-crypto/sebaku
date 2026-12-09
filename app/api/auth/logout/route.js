import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ACCESS_COOKIE, clearAuthCookies, signOutSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value || "";
  await signOutSession(accessToken);

  const response = NextResponse.json({ ok: true });
  clearAuthCookies(response);
  return response;
}
