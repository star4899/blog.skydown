import "server-only";

import { randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getBlogEnvironment, HttpError, rpc } from "./data-api";
import { csrfToken, digest, isSameOrigin, matchesSecret } from "./security";

const sessionCookie = () =>
  getBlogEnvironment() === "dev"
    ? "dev_blog_admin_session"
    : "blog_admin_session";
const maxAge = 2 * 60 * 60;
type Session = { id: string; token: string };

export const getAdminSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(sessionCookie())?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const id = await rpc<string | null>("find_session", {
    p_token_hash: digest(token),
  });
  return id ? { id, token } : null;
});

const browserOrigin = (request: Request) => {
  const configured = process.env.BLOG_ORIGIN;
  if (configured) return new URL(configured).origin;
  const url = new URL(request.url);
  if (
    process.env.NODE_ENV === "production" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new HttpError(503, "사이트 주소 설정이 필요합니다.");
  }
  return url.origin;
};

export const requireOrigin = (request: Request) => {
  if (!isSameOrigin(request, browserOrigin(request))) {
    throw new HttpError(403, "요청 출처를 확인할 수 없습니다.");
  }
};

export const requireAdmin = async (request: Request) => {
  requireOrigin(request);
  const session = await getAdminSession();
  if (!session) throw new HttpError(401, "로그인이 필요합니다.");
  if (
    !matchesSecret(
      request.headers.get("x-xsrf-token") ?? "",
      csrfToken(session.token),
    )
  ) {
    throw new HttpError(403, "요청 검증에 실패했습니다.");
  }
  return session;
};

const cookieOptions = (request: Request) => ({
  sameSite: "lax" as const,
  httpOnly: true,
  secure: browserOrigin(request).startsWith("https:"),
  path: "/",
});

export const signIn = async (
  request: Request,
  id: string,
  password: string,
  challenge: string,
) => {
  requireOrigin(request);
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret || !process.env.BLOG_USER_ID || !process.env.BLOG_USER_PASSWORD) {
    throw new HttpError(503, "관리자 로그인 설정이 필요합니다.");
  }
  const verification = await fetch(
    "https://www.google.com/recaptcha/api/siteverify",
    {
      method: "POST",
      body: new URLSearchParams({ secret, response: challenge }),
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    },
  ).catch(() => {
    throw new HttpError(503, "보안문자를 확인할 수 없습니다.");
  });
  if (!verification.ok)
    throw new HttpError(503, "보안문자를 확인할 수 없습니다.");
  const result: { success?: boolean; hostname?: string } =
    await verification.json();
  const hostname = new URL(browserOrigin(request)).hostname;
  if (!result.success || result.hostname !== hostname)
    throw new HttpError(403, "보안문자를 다시 확인해주세요.");
  if (
    !matchesSecret(id, process.env.BLOG_USER_ID) ||
    !matchesSecret(password, process.env.BLOG_USER_PASSWORD)
  ) {
    throw new HttpError(401, "아이디 또는 비밀번호를 확인해주세요.");
  }
  const store = await cookies();
  const cookieName = sessionCookie();
  const previous = store.get(cookieName)?.value;
  const token = randomBytes(32).toString("hex");
  await rpc("create_session", { p_token_hash: digest(token) });
  if (previous) await rpc("delete_session", { p_token_hash: digest(previous) });
  store.set(cookieName, token, { ...cookieOptions(request), maxAge });
  return {
    status: 200,
    type: false,
    loginState: true,
    redirect: true,
    post: [],
  };
};

export const signOut = async (request: Request) => {
  const session = await requireAdmin(request);
  await rpc("delete_session", { p_token_hash: digest(session.token) });
  (await cookies()).set(sessionCookie(), "", {
    ...cookieOptions(request),
    maxAge: 0,
  });
  return {
    status: 200,
    type: false,
    loginState: false,
    redirect: true,
    post: [],
  };
};

export const sessionResponse = async () => {
  const session = await getAdminSession();
  return session
    ? { loginState: true, csrfToken: csrfToken(session.token) }
    : { loginState: false };
};
