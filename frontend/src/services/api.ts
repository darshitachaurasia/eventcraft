export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type RequestOptions = {
  method?: "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  token?: string;
};

export async function api<T>(
  path: `/api/${string}`,
  { method, body, signal, token }: RequestOptions = {},
): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "The server could not be reached. Check your connection.",
    );
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const details =
      data && typeof data === "object" && "error" in data
        ? data.error
        : undefined;
    const code =
      details &&
      typeof details === "object" &&
      "code" in details &&
      typeof details.code === "string"
        ? details.code
        : "REQUEST_FAILED";
    const message =
      details &&
      typeof details === "object" &&
      "message" in details &&
      typeof details.message === "string"
        ? details.message
        : "The request could not be completed.";
    throw new ApiError(response.status, code, message);
  }
  if (data === undefined)
    throw new ApiError(
      502,
      "INVALID_RESPONSE",
      "The server returned an unreadable response.",
    );
  return data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";
}

export function outcomeIsUncertain(error: unknown) {
  return (
    error instanceof ApiError && (error.status === 0 || error.status >= 500)
  );
}
