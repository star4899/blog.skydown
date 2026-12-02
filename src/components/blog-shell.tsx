"use client";

import { useState } from "react";

import { Footer } from "@/components/footer";
import { GlobalNavigation } from "@/components/global-navigation";
import { Header } from "@/components/header";
import type { BlogCategory } from "@/data/categories";
import { cn } from "@/lib/utils";

interface BlogShellProps {
  children: React.ReactNode;
  loginState: boolean;
  categories: BlogCategory[];
}

export const BlogShell = ({
  children,
  loginState,
  categories,
}: BlogShellProps) => {
  const [navigationOpen, setNavigationOpen] = useState(false);

  const handleNavigationToggle = (): void => {
    setNavigationOpen((currentOpen) => !currentOpen);
  };

  return (
    <section id="wrap" className={cn(navigationOpen && "gnb-open")}>
      <a
        href="#content"
        className="fixed -top-[60px] right-0 left-0 z-[1000] h-[60px] border-2 border-[#f6b73c] bg-warning text-warning-foreground text-center text-base leading-[56px] focus:top-0"
      >
        Skip to Content
      </a>
      <div
        className={cn(
          "transition-[padding] duration-500 lg:pt-[80px] lg:pr-[30px]",
          navigationOpen ? "lg:pl-[330px]" : "lg:pl-[30px]",
        )}
      >
        <Header
          loginState={loginState}
          navigationOpen={navigationOpen}
          onNavigationToggle={handleNavigationToggle}
        />
        <GlobalNavigation
          open={navigationOpen}
          categories={categories}
          onNavigate={() => setNavigationOpen(false)}
        />
        {navigationOpen && (
          <button
            type="button"
            className="fixed inset-0 z-50 bg-overlay lg:hidden"
            aria-label="메뉴 닫기"
            onClick={() => setNavigationOpen(false)}
          />
        )}
        <main
          id="content"
          className="min-h-[calc(100dvh-50px)] bg-card px-5 pt-[140px] pb-[30px] shadow-[0_0_5px_rgba(0,0,0,0.3)] lg:mb-[30px] lg:min-h-[calc(100dvh-160px)] lg:p-[30px]"
        >
          {children}
        </main>
        <Footer />
      </div>
    </section>
  );
};
