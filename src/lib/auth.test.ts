import { describe, expect, it } from "vitest";

import { getLoginDestination, validateLogin } from "@/lib/auth";

describe("validateLogin", () => {
  it("필수 로그인 값을 검증한다", () => {
    expect(validateLogin({ id: "", password: "", grecaptcha: "" })).toBe(
      "아이디를 입력해주세요.",
    );
    expect(validateLogin({ id: "admin", password: "", grecaptcha: "" })).toBe(
      "비밀번호를 입력해주세요.",
    );
    expect(validateLogin({ id: "admin", password: "pw", grecaptcha: "" })).toBe(
      "자동 로그인 방지 코드를 확인해주세요.",
    );
    expect(
      validateLogin({ id: "admin", password: "pw", grecaptcha: "token" }),
    ).toBeNull();
  });
});

it("로그인 후 관리자 화면과 같은 오리진의 이전 화면으로 돌아간다", () => {
  expect(getLoginDestination("/front-end/javascript/42?page=2")).toBe(
    "/front-end/javascript/42?page=2",
  );
  expect(getLoginDestination("/admin/categories")).toBe("/admin/categories");
  expect(getLoginDestination("/a/..//example.com")).toBe("/");
  expect(getLoginDestination("//example.com")).toBe("/");
  expect(getLoginDestination("/\\example.com")).toBe("/");
});
