import { cookies } from "next/headers";

export const ACCESS_COOKIE = "sebaku_access_token";
export const REFRESH_COOKIE = "sebaku_refresh_token";

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase 환경변수(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)가 설정되지 않았습니다.");
  }
  return { url: url.replace(/\/$/, ""), key };
}

export function isSellerUser(user) {
  return user?.app_metadata?.role === "seller";
}

async function authFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  return fetch(`${url}/auth/v1${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
}

export async function signInWithPassword(email, password) {
  const res = await authFetch("/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) {
    const err = new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
    err.status = 401;
    throw err;
  }

  if (!isSellerUser(data.user)) {
    await signOutSession(data.access_token).catch(() => {});
    const err = new Error("판매자 권한이 없는 계정입니다.");
    err.status = 403;
    throw err;
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || "",
    expiresIn: data.expires_in || 3600,
    user: {
      id: data.user.id,
      email: data.user.email,
    },
  };
}

export async function getAuthUser(accessToken) {
  if (!accessToken) return null;
  const res = await authFetch("/user", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

export async function refreshAuthSession(refreshToken) {
  if (!refreshToken) return null;
  const res = await authFetch("/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token || !data?.user) {
    return null;
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresIn: data.expires_in || 3600,
    user: data.user,
  };
}

export async function signOutSession(accessToken) {
  if (!accessToken) return;
  await authFetch("/logout", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  }).catch(() => {});
}

function cookieBaseOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export function setAuthCookies(response, session) {
  const base = cookieBaseOptions();
  response.cookies.set(ACCESS_COOKIE, session.accessToken, {
    ...base,
    maxAge: session.expiresIn || 3600,
  });
  if (session.refreshToken) {
    response.cookies.set(REFRESH_COOKIE, session.refreshToken, {
      ...base,
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}

export function clearAuthCookies(response) {
  const base = cookieBaseOptions();
  response.cookies.set(ACCESS_COOKIE, "", { ...base, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...base, maxAge: 0 });
}

export async function hasAuthCookies() {
  const cookieStore = await cookies();
  return Boolean(
    cookieStore.get(ACCESS_COOKIE)?.value || cookieStore.get(REFRESH_COOKIE)?.value
  );
}

export async function getSellerSession() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value || "";
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value || "";

  if (accessToken) {
    const user = await getAuthUser(accessToken);
    if (user && isSellerUser(user)) {
      return {
        user: { id: user.id, email: user.email },
        accessToken,
        refreshedSession: null,
      };
    }
  }

  if (refreshToken) {
    const refreshed = await refreshAuthSession(refreshToken);
    if (refreshed && isSellerUser(refreshed.user)) {
      return {
        user: { id: refreshed.user.id, email: refreshed.user.email },
        accessToken: refreshed.accessToken,
        refreshedSession: refreshed,
      };
    }
  }

  return null;
}
