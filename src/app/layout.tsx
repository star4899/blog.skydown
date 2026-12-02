import type { Metadata } from "next";

import { BlogShell } from "@/components/blog-shell";
import { categoryTree } from "@/data/categories";
import { getCategories, getSession } from "@/lib/server-api";
import { QueryProvider } from "@/providers/query-provider";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://blog.skydown.co.kr"),
  title: { default: "blog.skydown", template: "%s | blog.skydown" },
  description: "일상과 웹 개발 경험을 기록하는 skydown의 개인 블로그",
  manifest: "/manifest.json",
  icons: { icon: "/favicon.ico" },
  alternates: { canonical: "/" },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [session, rows] = await Promise.all([
    getSession(),
    getCategories().catch(() => []),
  ]);

  return (
    <html lang="ko">
      <body>
        <QueryProvider>
          <BlogShell
            loginState={session.loginState}
            categories={categoryTree(rows)}
          >
            {children}
          </BlogShell>
        </QueryProvider>
      </body>
    </html>
  );
}
