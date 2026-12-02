import { requestJson } from "@/lib/api";

export const requestMutation = async <TResponse>(
  path: string,
  method: "POST" | "PUT" | "DELETE" | "PATCH",
  body?: unknown,
): Promise<TResponse> => {
  const headers = new Headers();
  if (path !== "/api/login") {
    const session = await requestJson<{ csrfToken?: string }>("/loginCheck", {
      cache: "no-store",
    });
    if (session.csrfToken) headers.set("x-xsrf-token", session.csrfToken);
  }
  if (body !== undefined && !(body instanceof FormData))
    headers.set("Content-Type", "application/json");
  return requestJson<TResponse>(path, {
    method,
    headers,
    credentials: "same-origin",
    body:
      body instanceof FormData
        ? body
        : body === undefined
          ? undefined
          : JSON.stringify(body),
  });
};
