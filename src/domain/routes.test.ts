import { describe, expect, it } from "vitest";

import { resolveBlogRoute } from "@/domain/routes";

describe("resolveBlogRoute", () => {
  it.each([
    {
      segments: ["modify", "other"],
      expected: { kind: "list", path: "/modify/other" },
    },
    { segments: [], expected: { kind: "list", path: "" } },
    { segments: ["front-end"], expected: { kind: "list", path: "/front-end" } },
    {
      segments: ["front-end", "javascript"],
      expected: { kind: "list", path: "/front-end/javascript" },
    },
  ])("목록 경로를 판별한다: $segments", ({ segments, expected }) => {
    expect(resolveBlogRoute(segments)).toEqual(expected);
  });

  it.each([
    {
      segments: ["front-end", "42"],
      expected: { kind: "post", path: "/front-end/42", postIndex: 42 },
    },
    {
      segments: ["front-end", "javascript", "42"],
      expected: {
        kind: "post",
        path: "/front-end/javascript/42",
        postIndex: 42,
      },
    },
  ])("상세 경로를 판별한다: $segments", ({ segments, expected }) => {
    expect(resolveBlogRoute(segments)).toEqual(expected);
  });

  it.each([
    { segments: ["login"], kind: "login" },
    { segments: ["write"], kind: "write" },
    { segments: ["modify", "42"], kind: "modify" },
    { segments: ["search", "next.js"], kind: "search" },
  ])(
    "예약 경로를 카테고리로 취급하지 않는다: $segments",
    ({ segments, kind }) => {
      expect(resolveBlogRoute(segments).kind).toBe(kind);
    },
  );

  it.each([
    ["front-end", "javascript", "extra"],
    ["front-end", "1e3"],
    ["search"],
    ["front-end", "javascript", "extra", "42"],
  ])("잘못된 경로를 거부한다: %j", (...segments) => {
    expect(resolveBlogRoute(segments)).toEqual({ kind: "invalid" });
  });
});
