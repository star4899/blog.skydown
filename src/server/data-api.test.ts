// @vitest-environment node

import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetcher = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.resetModules();
  fetcher.mockReset().mockImplementation(async () => Response.json([]));
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "fixture");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  ["development", undefined, "dev_api"],
  ["production", "development", "dev_api"],
  ["production", "production", "api"],
] as const)(
  "uses the Data API schema for %s with DB_ENV=%s",
  async (mode, env, schema) => {
    vi.stubEnv("NODE_ENV", mode);
    vi.stubEnv("DB_ENV", env);
    const { rpc } = await import("./data-api");

    await expect(rpc("categories")).resolves.toEqual([]);

    const [, options] = fetcher.mock.calls[0];
    expect(new Headers(options?.headers).get("Content-Profile")).toBe(schema);
  },
);

it.each([undefined, "dev", "live"])(
  "rejects an invalid production environment: %s",
  async (env) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DB_ENV", env);
    const { rpc } = await import("./data-api");

    await expect(rpc("categories")).rejects.toMatchObject({ status: 503 });
    expect(fetcher).not.toHaveBeenCalled();
  },
);
