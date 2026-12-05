// Typed fetch layer over the FastAPI backend. Base is the relative "/api" prefix so the
// same code works in dev (Vite proxies /api → :8001) and behind a single origin in prod.
const BASE = "/api";

// Fields are declared, not constructor parameter properties: tsconfig sets
// erasableSyntaxOnly, which rejects `constructor(readonly status: number)`.
export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown) {
    super(`request failed with ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

type JsonBody = unknown;

async function request<T>(method: string, path: string, body?: JsonBody, token?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // FastAPI reports request-validation failures as 422 with a {detail: [...]} body.
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new ApiError(res.status, errBody);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// The response type is yours to declare: nothing infers across the Python boundary, so a
// TS interface here mirrors the endpoint's Pydantic model by hand — keep the two in sync.
// Pass a Clerk session token (useAuth().getToken()) as `token` for protected endpoints.
export const apiGet = <T>(path: string, token?: string) => request<T>("GET", path, undefined, token);
export const apiPost = <T>(path: string, body?: JsonBody, token?: string) =>
  request<T>("POST", path, body ?? null, token);
export const apiPut = <T>(path: string, body?: JsonBody, token?: string) =>
  request<T>("PUT", path, body ?? null, token);
export const apiPatch = <T>(path: string, body?: JsonBody, token?: string) =>
  request<T>("PATCH", path, body ?? null, token);
export const apiDelete = <T>(path: string, token?: string) => request<T>("DELETE", path, undefined, token);

/** Human-readable message from an ApiError's FastAPI body ({"detail": ...}). */
export function errMsg(e: unknown): string {
  if (e instanceof ApiError) {
    const detail = (e.body as { detail?: unknown } | null)?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      const first = detail[0] as { msg?: string } | undefined;
      return first?.msg ?? e.message;
    }
    return e.message;
  }
  return e instanceof Error ? e.message : "Something went wrong";
}
