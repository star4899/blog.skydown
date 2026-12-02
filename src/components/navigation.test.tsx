import { describe, expect, it } from "vitest";

import { getPageHref, normalizePage, toSearchPath } from "@/lib/navigation";

describe("toSearchPath", () => {
  it("검색어의 경로 문자를 안전하게 인코딩한다", () => {
    expect(toSearchPath("Next.js 마이그레이션")).toBe(
      "/search/Next.js%20%EB%A7%88%EC%9D%B4%EA%B7%B8%EB%A0%88%EC%9D%B4%EC%85%98",
    );
  });

  it("빈 검색어는 경로를 만들지 않는다", () => {
    expect(toSearchPath("   ")).toBeNull();
  });
});

describe("페이지 이동", () => {
  it("페이지를 유효 범위로 보정하고 기존 query를 유지한다", () => {
    expect(normalizePage(0, 5)).toBe(1);
    expect(normalizePage(8, 5)).toBe(5);
    expect(getPageHref("/front-end", 2)).toBe("/front-end?page=2");
    expect(getPageHref("/front-end", 1)).toBe("/front-end");
  });
});
