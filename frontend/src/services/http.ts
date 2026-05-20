export type HttpOptions = {
  baseUrl?: string;
  timeoutMs?: number;
};

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

type RequestOpts = RequestInit & { parseJson?: boolean };

export class HttpClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private onForbidden: (() => void) | null = null;

  constructor(opts: HttpOptions = {}) {
    this.baseUrl = opts.baseUrl ?? import.meta.env.VITE_API_BASE_URL ?? "/api";
    this.timeoutMs = opts.timeoutMs ?? 30_000;
  }

  setOnForbidden(handler: () => void) {
    this.onForbidden = handler;
  }

  private url(path: string) {
    return this.baseUrl.replace(/\/$/, "") + path;
  }

  private async request<T>(path: string, init: RequestOpts = {}): Promise<T> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      const res = await fetch(this.url(path), {
        ...init,
        signal: ctrl.signal,
        credentials: "same-origin",
        headers: {
          ...(init.headers ?? {}),
        },
      });

      if (res.status === 403) {
        this.onForbidden?.();
        let body: unknown;
        try {
          body = await res.json();
        } catch {
          body = undefined;
        }
        throw new HttpError("Corporate access denied", 403, body);
      }

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new HttpError(`HTTP ${res.status} ${res.statusText}${text ? `: ${text}` : ""}`, res.status);
      }

      if (init.parseJson === false) return undefined as T;
      return (await res.json()) as T;
    } finally {
      clearTimeout(t);
    }
  }

  async getJson<TResponse>(path: string, init: RequestInit = {}): Promise<TResponse> {
    return this.request<TResponse>(path, { ...init, method: "GET" });
  }

  async postJson<TResponse>(path: string, body: unknown, init: RequestInit = {}): Promise<TResponse> {
    return this.request<TResponse>(path, {
      ...init,
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(init.headers ?? {}),
      },
      body: JSON.stringify(body),
    });
  }
}

export const http = new HttpClient();
