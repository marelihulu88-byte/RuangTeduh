import type { ApiResponse } from "./contracts";

export class ApiClientError extends Error {
  readonly code: string;
  readonly requestId?: string;
  readonly status?: number;

  constructor(message: string, code: string, requestId?: string, status?: number) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.requestId = requestId;
    this.status = status;
  }
}

const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").trim();
const configuredEnvironment = (import.meta.env.VITE_APP_ENV ?? "development").trim().toLowerCase();

export function isDevelopmentApiConfigured(): boolean {
  return Boolean(configuredBaseUrl) || configuredEnvironment === "development";
}

function resolveApiUrl(path: string): URL {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new ApiClientError("Jalur API tidak valid.", "INVALID_API_PATH");
  }
  if (!isDevelopmentApiConfigured()) {
    throw new ApiClientError("API Development belum dikonfigurasi.", "API_NOT_CONFIGURED");
  }
  const baseUrl = configuredBaseUrl || (configuredEnvironment === "development" ? window.location.origin : "");
  if (!baseUrl) throw new ApiClientError("API Development belum dikonfigurasi.", "API_NOT_CONFIGURED");
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && !(configuredEnvironment === "development" && ["localhost", "127.0.0.1"].includes(base.hostname))) {
    throw new ApiClientError("API harus menggunakan HTTPS di luar localhost Development.", "INSECURE_API_ORIGIN");
  }
  return new URL(path.slice(1), base.toString().endsWith("/") ? base : new URL(base.toString() + "/"));
}

let activeApiRequests = 0;

function announceApiLoading(active: number): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("rt2:api-loading", { detail: { active } }));
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 12000,
  showLoading = true,
): Promise<T> {
  if (showLoading) {
    activeApiRequests += 1;
    announceApiLoading(activeApiRequests);
  }
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  headers.set("X-Requested-With", "RuangTeduh-2.0");

  try {
    const response = await fetch(resolveApiUrl(path), {
      ...init,
      headers,
      credentials: "include",
      signal: controller.signal,
    });
    let payload: ApiResponse<T>;
    try {
      payload = await response.json() as ApiResponse<T>;
    } catch {
      throw new ApiClientError("Server mengirim jawaban yang tidak dapat dibaca.", "INVALID_SERVER_RESPONSE", undefined, response.status);
    }
    if (!response.ok || !payload.ok) {
      if (!payload.ok) {
        throw new ApiClientError(payload.error.message, payload.error.code, payload.requestId, response.status);
      }
      throw new ApiClientError("Permintaan ke server tidak berhasil.", "HTTP_ERROR", payload.requestId, response.status);
    }
    return payload.data;
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiClientError("Server terlalu lama merespons. Coba lagi.", "REQUEST_TIMEOUT");
    }
    throw new ApiClientError("Tidak dapat terhubung ke layanan Development.", "NETWORK_ERROR");
  } finally {
    window.clearTimeout(timeout);
    if (showLoading) {
      activeApiRequests = Math.max(0, activeApiRequests - 1);
      announceApiLoading(activeApiRequests);
    }
  }
}
