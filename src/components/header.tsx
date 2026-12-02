"use client";

import { FormEvent, useRef, useState } from "react";
import {
  FolderIcon,
  LightBulbIcon,
  LockClosedIcon,
  LockOpenIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { requestMutation } from "@/lib/client-api";
import { toSearchPath } from "@/lib/navigation";
import type { SessionResponse } from "@/types/api";

interface HeaderProps {
  loginState: boolean;
  navigationOpen: boolean;
  onNavigationToggle: () => void;
}

export const Header = ({
  loginState,
  navigationOpen,
  onNavigationToggle,
}: HeaderProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const [searchValue, setSearchValue] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleSearch = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const searchPath = toSearchPath(searchValue);
    if (searchPath) {
      router.push(searchPath);
      return;
    }
    setSearchValue("");
    searchInputRef.current?.focus();
  };

  const handleLogout = async (): Promise<void> => {
    try {
      await requestMutation<SessionResponse>("/api/logout", "POST");
      router.push("/");
      router.refresh();
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "로그아웃에 실패했습니다.",
      );
    }
  };

  return (
    <header className="fixed top-0 right-0 left-0 z-[100] flex h-[110px] justify-between bg-brand px-[30px] py-[10px] lg:h-[60px]">
      <h1 className="ml-[50px] flex-1">
        <Link
          href="/"
          className="font-noto text-xl leading-10 font-bold text-brand-foreground lg:text-[25px] lg:leading-normal"
        >
          blog.skydown
        </Link>
      </h1>
      <form
        id="search"
        className="absolute right-[30px] bottom-[10px] left-[30px] h-10 bg-primary p-1.5 lg:relative lg:right-auto lg:bottom-auto lg:left-auto lg:mx-auto lg:min-w-[400px] lg:max-w-[500px] lg:flex-1"
        onSubmit={handleSearch}
        role="search"
      >
        <span className="relative block pl-10">
          <button
            type="submit"
            className="absolute top-0 left-0 flex h-7 w-7 items-center justify-center text-brand-foreground/60 focus:text-brand-foreground focus:outline-none"
            aria-label="검색"
          >
            <MagnifyingGlassIcon className="size-[18px]" aria-hidden="true" />
          </button>
          <label>
            <span className="sr-only">게시물 검색</span>
            <input
              ref={searchInputRef}
              type="search"
              value={searchValue}
              placeholder="게시물 검색"
              onChange={(event) => setSearchValue(event.target.value)}
              className="h-7 w-full bg-transparent text-sm leading-7 text-brand-foreground outline-none placeholder:text-brand-foreground/60 focus:placeholder:text-brand-foreground"
            />
          </label>
        </span>
      </form>
      <section id="util" className="min-w-fit flex-1 pt-2 text-right">
        {loginState ? (
          <>
            <button
              type="button"
              className="ml-[15px] inline-flex size-6 items-center justify-center text-brand-foreground"
              aria-label="로그아웃"
              onClick={handleLogout}
            >
              <LockOpenIcon className="size-6" aria-hidden="true" />
            </button>
            <Link
              href="/write"
              className="ml-[15px] inline-flex size-6 items-center justify-center text-brand-foreground"
              aria-label="글 쓰기"
            >
              <PencilSquareIcon className="size-6" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/categories"
              className="ml-[10px] inline-flex size-6 items-center justify-center text-brand-foreground"
              aria-label="카테고리 관리"
            >
              <FolderIcon className="size-6" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <Link
            href={
              pathname === "/"
                ? "/login"
                : `/login?next=${encodeURIComponent(pathname)}`
            }
            className="ml-[15px] inline-flex size-6 items-center justify-center text-brand-foreground"
            aria-label="login"
          >
            <LockClosedIcon className="size-6" aria-hidden="true" />
          </Link>
        )}
        <Link
          href="/search/complete"
          className="ml-[15px] inline-flex size-6 items-center justify-center text-brand-foreground"
          aria-label="작성중"
        >
          <LightBulbIcon className="size-6" aria-hidden="true" />
        </Link>
      </section>
      <button
        id="gnb-btn"
        type="button"
        aria-label="nav"
        aria-expanded={navigationOpen}
        aria-controls="gnb-wrap"
        className="absolute top-[18px] left-[30px] h-6 w-6"
        onClick={onNavigationToggle}
      >
        <span
          className={`absolute top-1 left-[3px] h-0.5 w-[18px] bg-brand-foreground transition-transform duration-300 ${navigationOpen ? "translate-y-[7px] -rotate-45" : ""}`}
        />
        {!navigationOpen && (
          <span className="absolute top-[11px] left-[3px] h-0.5 w-[18px] bg-brand-foreground" />
        )}
        <span
          className={`absolute bottom-1 left-[3px] h-0.5 w-[18px] bg-brand-foreground transition-transform duration-300 ${navigationOpen ? "-translate-y-[7px] rotate-45" : ""}`}
        />
      </button>
    </header>
  );
};
