import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/components/login-form";
import { getLoginDestination } from "@/lib/auth";
import { getSession } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "관리자 로그인",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const session = await getSession().catch(() => ({ loginState: false }));
  if (session.loginState) {
    const { next } = await searchParams;
    redirect(getLoginDestination(typeof next === "string" ? next : null));
  }
  return (
    <Suspense
      fallback={
        <p className="text-center text-sm text-muted-foreground">
          로그인 화면을 불러오는 중…
        </p>
      }
    >
      <LoginForm
        siteKey={
          process.env.RECAPTCHA_SITE_KEY ??
          process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY
        }
      />
    </Suspense>
  );
}
