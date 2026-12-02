import { describe, expect, it, vi } from "vitest";

import { ApiError, requestJson } from "@/lib/api";

describe("requestJson", () => {
  it("정상 JSON 응답을 반환한다", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ status: 200, post: [] }));

    await expect(
      requestJson("https://example.com/api", {}, fetcher),
    ).resolves.toEqual({
      status: 200,
      post: [],
    });
  });

  it.each([401, 403, 404, 500])(
    "HTTP %s 상태를 ApiError로 보존한다",
    async (status) => {
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json({ msg: `error-${status}` }, { status }),
        );

      await expect(
        requestJson("https://example.com/api", {}, fetcher),
      ).rejects.toMatchObject({
        name: "ApiError",
        status,
        message: `error-${status}`,
      } satisfies Partial<ApiError>);
    },
  );

  it("손상된 JSON 응답을 성공으로 처리하지 않는다", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("not-json", { status: 200 }));

    await expect(
      requestJson("https://example.com/api", {}, fetcher),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
    } satisfies Partial<ApiError>);
  });
});
