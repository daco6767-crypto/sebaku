import { NextResponse } from "next/server";
import {
  clearAuthCookies,
  getSellerSession,
  hasAuthCookies,
  setAuthCookies,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSellerSession();
    if (!session) {
      const response = NextResponse.json({ authenticated: false, user: null });
      if (await hasAuthCookies()) {
        clearAuthCookies(response);
      }
      return response;
    }

    const response = NextResponse.json({
      authenticated: true,
      user: session.user,
    });
    if (session.refreshedSession) {
      setAuthCookies(response, session.refreshedSession);
    }
    return response;
  } catch {
    return NextResponse.json({ authenticated: false, user: null });
  }
}
