import "server-only";

import { createClient } from "@supabase/supabase-js";

type RpcSchema = "api" | "dev_api";
type Database = Record<
  RpcSchema,
  {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: Record<
      string,
      { Args: Record<string, unknown>; Returns: unknown }
    >;
  }
>;

export const getBlogEnvironment = () => {
  const environment =
    process.env.DB_ENV ??
    (process.env.NODE_ENV === "development" ? "development" : undefined);
  if (environment === "development") return "dev";
  if (environment === "production") return "live";
  throw new HttpError(
    503,
    "DB_ENV에 development 또는 production을 설정해주세요.",
  );
};

let client: ReturnType<typeof createClient<Database, RpcSchema>> | undefined;
export const getClient = () => {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new HttpError(503, "데이터베이스 연결 설정이 필요합니다.");
  const schema = getBlogEnvironment() === "dev" ? "dev_api" : "api";
  client = createClient<Database, RpcSchema>(url, key, {
    db: { schema },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
  return client;
};

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const rpc = async <T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> => {
  const { data, error } = await getClient().rpc(name, args);
  if (error) {
    if (error.code === "P0002")
      throw new HttpError(404, "요청한 항목을 찾을 수 없습니다.");
    if (
      ["22023", "22P02", "22007", "22008", "23502", "23503", "23514"].includes(
        error.code,
      )
    ) {
      throw new HttpError(400, "입력값을 확인해주세요.");
    }
    if (error.code === "23505")
      throw new HttpError(409, "이미 처리된 요청입니다.");
    throw new HttpError(503, "데이터를 불러오지 못했습니다.");
  }
  return data as T;
};

export const respond = async (work: () => Promise<unknown>) => {
  try {
    const data = await work();
    if (data instanceof Response) return data;
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json(
        { status: error.status, msg: error.message },
        {
          status: error.status,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
    return Response.json(
      { status: 500, msg: "요청을 처리하지 못했습니다." },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
};

export const jsonBody = async (
  request: Request,
): Promise<Record<string, unknown>> => {
  if (!request.body) throw new HttpError(400, "요청 내용을 확인해주세요.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  const chunks: string[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4 * 1024 * 1024) {
        await reader.cancel().catch(() => {});
        throw new HttpError(413, "요청 용량을 확인해주세요.");
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    const body: unknown = JSON.parse(chunks.join("") + decoder.decode());
    if (typeof body !== "object" || !body || Array.isArray(body)) throw Error();
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "요청 내용을 확인해주세요.");
  }
};

export const requiredText = (value: unknown, limit: number) => {
  if (typeof value !== "string" || !value.trim() || value.length > limit) {
    throw new HttpError(400, "입력값을 확인해주세요.");
  }
  return value;
};

export const uuid = (value: unknown) => {
  const id = requiredText(value, 36);
  if (!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) {
    throw new HttpError(400, "식별자를 확인해주세요.");
  }
  return id;
};
