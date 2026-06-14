import type { ApiError } from "./types";

export class LocalApiError extends Error {
  status: number;
  detail: ApiError | null;
  constructor(message: string, status: number, detail: ApiError | null) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function handle<T>(resp: Response): Promise<T> {
  if (resp.status === 204) {
    return null as unknown as T;
  }
  if (!resp.ok) {
    let detail: ApiError | null = null;
    let message = `HTTP ${resp.status}`;
    try {
      const body = await resp.json();
      if (body && typeof body === "object") {
        if ("detail" in body && typeof body.detail === "object") {
          detail = body.detail as ApiError;
          message = detail?.error ?? message;
        } else if ("detail" in body && typeof body.detail === "string") {
          message = body.detail;
        }
      }
    } catch {
      /* non-json body */
    }
    throw new LocalApiError(message, resp.status, detail);
  }
  const ct = resp.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    return (await resp.json()) as T;
  }
  return (await resp.text()) as unknown as T;
}

async function request<T>(
  method: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const resp = await fetch(path, {
    method,
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });
  return handle<T>(resp);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) =>
    request<T>("POST", path, {
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>("PUT", path, {
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => request<T>("DELETE", path),

  /** Streaming upload with progress callback. */
  async uploadFile(
    path: string,
    file: File,
    opts: { printAfter?: boolean; overwrite?: boolean; onProgress?: (pct: number) => void } = {},
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const params = new URLSearchParams({ path });
      if (opts.printAfter) params.set("print_after_upload", "true");
      if (opts.overwrite) params.set("overwrite", "true");
      xhr.open("PUT", `/api/local/printer/files?${params}`);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && opts.onProgress) {
          opts.onProgress((e.loaded / e.total) * 100);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else {
          let detail: ApiError | null = null;
          try {
            const body = JSON.parse(xhr.responseText);
            detail = body?.detail ?? null;
          } catch {
            /* ignore */
          }
          reject(
            new LocalApiError(
              detail?.error ?? `Upload failed (HTTP ${xhr.status})`,
              xhr.status,
              detail,
            ),
          );
        }
      };
      xhr.onerror = () =>
        reject(new LocalApiError("Network error during upload", 0, null));
      xhr.send(file);
    });
  },
};
