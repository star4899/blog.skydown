type Fetcher = typeof fetch;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getString = (
  record: Record<string, unknown>,
  key: string,
  fallback = "",
): string => (typeof record[key] === "string" ? record[key] : fallback);

export class ApiError extends Error {
  readonly status: number;
  readonly payload?: unknown;

  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

const readResponseJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    throw new ApiError(502, "API 응답을 해석할 수 없습니다.");
  }
};

export const requestJson = async <T = unknown>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  fetcher: Fetcher = fetch,
): Promise<T> => {
  const response = await fetcher(input, init);
  let payload: unknown;

  try {
    payload = await readResponseJson(response);
  } catch (error) {
    if (!response.ok && error instanceof ApiError) {
      throw new ApiError(response.status, response.statusText || error.message);
    }
    throw error;
  }

  if (!response.ok) {
    const message = isRecord(payload)
      ? getString(payload, "msg", response.statusText)
      : response.statusText;
    throw new ApiError(
      response.status,
      message || "API 요청에 실패했습니다.",
      payload,
    );
  }

  return payload as T;
};
