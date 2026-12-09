import { NextResponse } from "next/server";
import { setAuthCookies, signInWithPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password.trim()) {
      return NextResponse.json(
        { error: "이메일과 비밀번호를 모두 입력해 주세요." },
        { status: 400 }
      );
    }

    const session = await signInWithPassword(email, password);
    const response = NextResponse.json({ user: session.user });
    setAuthCookies(response, session);
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "로그인에 실패했습니다." },
      { status: err?.status || 401 }
    );
  }
}
