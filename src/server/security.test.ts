import { expect, it } from "vitest";
import { csrfToken, isSameOrigin, matchesSecret } from "./security";

it("binds a CSRF token to its session and compares credentials safely", () => {
  expect(csrfToken("session-one")).toBe(csrfToken("session-one"));
  expect(csrfToken("session-one")).not.toBe(csrfToken("session-two"));
  expect(matchesSecret("valid", "valid")).toBe(true);
  expect(matchesSecret("valid", "other")).toBe(false);
  expect(matchesSecret("valid", undefined)).toBe(false);
});

it("accepts only the configured browser origin for changes", () => {
  const request = (origin?: string) =>
    new Request("http://internal/api/write", {
      headers: origin ? { origin } : {},
    });
  expect(
    isSameOrigin(
      request("https://blog.skydown.co.kr"),
      "https://blog.skydown.co.kr",
    ),
  ).toBe(true);
  expect(
    isSameOrigin(request("https://example.com"), "https://blog.skydown.co.kr"),
  ).toBe(false);
  expect(isSameOrigin(request(), "https://blog.skydown.co.kr")).toBe(false);
});
