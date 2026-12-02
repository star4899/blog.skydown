"use client";

import { FormEvent, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { getPageHref, normalizePage } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface PageNavProps {
  pathname: string;
  currentPage: number;
  total: number;
}

export const PageNav = ({ pathname, currentPage, total }: PageNavProps) => {
  const totalPages = Math.max(Math.ceil(total / 10), 1);
  const safeCurrentPage = normalizePage(currentPage, totalPages);
  const [pageValue, setPageValue] = useState(String(safeCurrentPage));
  const router = useRouter();

  if (totalPages <= 1) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    router.push(
      getPageHref(pathname, normalizePage(Number(pageValue), totalPages)),
    );
  };

  return (
    <nav
      aria-label="페이지 탐색"
      id="pagination"
      className="flex items-center justify-center pt-[30px] leading-10"
    >
      {safeCurrentPage > 1 ? (
        <Link
          href={getPageHref(pathname, safeCurrentPage - 1)}
          className="mx-[30px] inline-flex h-10 w-10 min-w-10 items-center justify-center bg-primary text-white"
          aria-label="이전 페이지"
        >
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
        </Link>
      ) : (
        <span
          className="mx-[30px] inline-flex h-10 w-10 min-w-10 items-center justify-center bg-primary text-white opacity-50"
          aria-label="이전 페이지"
        >
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
        </span>
      )}
      <form
        className="flex items-center text-base text-black"
        onSubmit={handleSubmit}
      >
        <label htmlFor="page-number" className="sr-only">
          이동할 페이지
        </label>
        <input
          id="page-number"
          type="number"
          min={1}
          max={totalPages}
          value={pageValue}
          onChange={(event) => setPageValue(event.target.value)}
          onBlur={() =>
            setPageValue(String(normalizePage(Number(pageValue), totalPages)))
          }
          className="font-noto mx-[5px] h-10 w-[60px] border border-[#36738e] text-center text-base text-primary outline-none"
        />
        /<span className="font-noto mx-[5px]">{totalPages}</span>
        <button
          type="submit"
          className={cn(
            "mx-[5px] inline-flex h-10 w-[60px] items-center justify-center bg-primary text-white",
          )}
          aria-label="이동"
        >
          <MagnifyingGlassIcon className="size-4" aria-hidden="true" />
        </button>
      </form>
      {safeCurrentPage < totalPages ? (
        <Link
          href={getPageHref(pathname, safeCurrentPage + 1)}
          className="mx-[30px] inline-flex h-10 w-10 min-w-10 items-center justify-center bg-primary text-white"
          aria-label="다음 페이지"
        >
          <ChevronRightIcon className="size-5" aria-hidden="true" />
        </Link>
      ) : (
        <span
          className="mx-[30px] inline-flex h-10 w-10 min-w-10 items-center justify-center bg-primary text-white opacity-50"
          aria-label="다음 페이지"
        >
          <ChevronRightIcon className="size-5" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
};
