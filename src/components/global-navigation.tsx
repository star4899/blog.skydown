"use client";

import { useState } from "react";
import {
  CameraIcon,
  ChevronDownIcon,
  CodeBracketIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { BlogCategory } from "@/data/categories";
import { cn } from "@/lib/utils";

interface GlobalNavigationProps {
  open: boolean;
  categories: BlogCategory[];
  onNavigate: () => void;
}

export const GlobalNavigation = ({
  open,
  categories,
  onNavigate,
}: GlobalNavigationProps) => {
  const pathname = usePathname();
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );

  const handleSubcategoryToggle = (href: string): void => {
    setExpandedCategories((currentCategories) => {
      const nextCategories = new Set(currentCategories);
      if (nextCategories.has(href)) nextCategories.delete(href);
      else nextCategories.add(href);
      return nextCategories;
    });
  };

  return (
    <section
      id="gnb-wrap"
      inert={!open}
      className={cn(
        "fixed top-[110px] bottom-0 left-[-220px] z-[100] w-[220px] border-r-2 border-brand bg-card px-[10px] pt-[30px] pb-[100px] shadow-[0_5px_5px_rgba(0,0,0,0.3)] transition-transform duration-500 will-change-transform lg:top-[60px] lg:left-[-300px] lg:w-[300px] lg:pr-0 lg:pl-[30px]",
        open && "translate-x-full",
      )}
    >
      <nav aria-label="블로그 카테고리" className="h-full overflow-y-auto">
        <ul>
          {categories.map((category) => {
            const active = pathname === category.href;
            const expanded = expandedCategories.has(category.href);

            return (
              <li key={category.href} className="relative pl-[45px]">
                <Link
                  href={category.href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "block h-10 bg-[url('/images/folder.svg')] bg-[length:20px_auto] bg-left bg-no-repeat pl-[30px] text-base leading-10 font-normal text-foreground",
                    active && "bg-[url('/images/folder_open.svg')]",
                  )}
                >
                  {category.label}
                </Link>
                {category.children.length > 0 && (
                  <>
                    <button
                      type="button"
                      aria-label={`${category.label}-sub`}
                      aria-expanded={expanded}
                      className="absolute top-[5px] left-[10px] h-[30px] w-[30px] text-center text-sm leading-[30px] text-[#747474] outline-none"
                      onClick={() => handleSubcategoryToggle(category.href)}
                    >
                      <ChevronDownIcon
                        className={cn(
                          "mx-auto size-3.5 transition-transform",
                          expanded ? "rotate-0" : "-rotate-90",
                        )}
                        aria-hidden="true"
                      />
                    </button>
                    {expanded && (
                      <ul id={`sub-${category.id}`}>
                        {category.children.map((child) => (
                          <li key={child.href} className="pl-[30px]">
                            <Link
                              href={child.href}
                              aria-current={
                                pathname === child.href ? "page" : undefined
                              }
                              onClick={onNavigate}
                              className={cn(
                                "block h-10 bg-[url('/images/folder.svg')] bg-[length:20px_auto] bg-left bg-no-repeat pl-[30px] text-xs leading-10 font-normal text-foreground",
                                pathname === child.href &&
                                  "bg-[url('/images/folder_open.svg')]",
                              )}
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <section className="absolute right-0 bottom-[30px] left-0 px-10">
        <h2 className="mb-[10px] text-sm font-bold">Skydown Channel</h2>
        <ul className="flex gap-[5px]">
          <li>
            <a
              href="https://github.com/star4899"
              className="inline-flex size-5 items-center justify-center"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub"
            >
              <CodeBracketIcon className="size-5" aria-hidden="true" />
            </a>
          </li>
          <li>
            <a
              href="https://www.facebook.com/profile.php?id=100001307904091"
              className="inline-flex size-5 items-center justify-center"
              target="_blank"
              rel="noreferrer"
              aria-label="facebook"
            >
              <UsersIcon className="size-5" aria-hidden="true" />
            </a>
          </li>
          <li>
            <a
              href="https://www.instagram.com/skydown_/"
              className="inline-flex size-5 items-center justify-center"
              target="_blank"
              rel="noreferrer"
              aria-label="instagram"
            >
              <CameraIcon className="size-5" aria-hidden="true" />
            </a>
          </li>
        </ul>
      </section>
    </section>
  );
};
