/**
 * RUANGTEDUH 2.0 — DEVELOPMENT GATEWAY
 *
 * Deploy as a SEPARATE Cloudflare Worker (never replace the production Worker).
 * Required Worker variables/secrets:
 *   APPS_SCRIPT_DEV_URL  (secret): Development Apps Script /exec URL
 *   DEV_ALLOWED_ORIGIN  (variable): exact HTTPS origin of the Development frontend
 *
 * Read-only routes:
 *   GET /api/v1/health
 *   GET /api/v1/public/works
 *   GET /api/v1/public/works/:workId
 *
 * No D1 binding, production URL, or write route is used here.
 */

function jsonResponse(payload, status, origin, allowedOrigin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin",
  };
  if (origin && allowedOrigin && origin === allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Accept, Content-Type, X-Requested-With";
    headers["Access-Control-Max-Age"] = "600";
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

function failure(code, message, requestId) {
  return { ok: false, error: { code, message }, requestId };
}

function makeRequestId() {
  return crypto.randomUUID();
}

function buildAppsScriptUrl(base, action, params) {
  const target = new URL(base);
  target.search = "";
  target.searchParams.set("action", action);
  for (const [key, value] of params.entries()) {
    if (key !== "action" && value !== "") target.searchParams.set(key, value);
  }
  return target;
}

async function callAppsScript(target, requestId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(target.toString(), {
      method: "GET",
      redirect: "follow",
      headers: { "Accept": "application/json", "X-Request-ID": requestId },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, error: { code: "UPSTREAM_HTTP_ERROR", message: "Layanan database Development tidak merespons dengan benar." }, requestId };
    }
    const text = await response.text();
    if (text.length > 1_000_000) {
      return { ok: false, error: { code: "UPSTREAM_RESPONSE_TOO_LARGE", message: "Jawaban database Development terlalu besar." }, requestId };
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      return { ok: false, error: { code: "UPSTREAM_INVALID_JSON", message: "Jawaban database Development tidak dapat dibaca." }, requestId };
    }
    if (!payload || typeof payload !== "object" || typeof payload.ok !== "boolean") {
      return { ok: false, error: { code: "UPSTREAM_INVALID_ENVELOPE", message: "Format jawaban database Development tidak sesuai." }, requestId };
    }
    if (payload.ok === true && Object.prototype.hasOwnProperty.call(payload, "data")) {
      return { ok: true, data: payload.data, requestId: payload.requestId || requestId };
    }
    const upstreamError = payload.error || {};
    return {
      ok: false,
      error: {
        code: String(upstreamError.code || "DEVELOPMENT_API_ERROR"),
        message: String(upstreamError.message || "Permintaan database Development gagal."),
      },
      requestId: payload.requestId || requestId,
    };
  } catch (error) {
    const timedOut = error && error.name === "AbortError";
    return {
      ok: false,
      error: {
        code: timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
        message: timedOut ? "Database Development terlalu lama merespons." : "Tidak dapat menghubungi database Development.",
      },
      requestId,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);

    // Serve the Vite-built Development frontend for non-API paths.
    // API routes below remain isolated behind the Development origin and Apps Script checks.
    if (!incoming.pathname.startsWith("/api/v1/")) {
      if (!env.ASSETS) {
        return new Response("Development frontend assets are not configured.", { status: 503 });
      }
      return env.ASSETS.fetch(request);
    }

    const requestId = makeRequestId();
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = String(env.DEV_ALLOWED_ORIGIN || "").trim();

    if (!allowedOrigin || !/^https:\/\//i.test(allowedOrigin)) {
      return jsonResponse(failure("GATEWAY_NOT_CONFIGURED", "Origin Development belum dikonfigurasi dengan HTTPS.", requestId), 503, "", "");
    }
    if (origin && origin !== allowedOrigin) {
      return jsonResponse(failure("ORIGIN_NOT_ALLOWED", "Asal permintaan tidak diizinkan.", requestId), 403, "", "");
    }
    if (request.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 204 });
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowedOrigin,
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Accept, Content-Type, X-Requested-With",
          "Access-Control-Max-Age": "600",
          "Vary": "Origin",
        },
      });
    }
    if (request.method !== "GET") {
      return jsonResponse(failure("METHOD_NOT_ALLOWED", "Gateway Development hanya menerima GET untuk tahap ini.", requestId), 405, origin, allowedOrigin);
    }
    if (!env.APPS_SCRIPT_DEV_URL) {
      return jsonResponse(failure("UPSTREAM_NOT_CONFIGURED", "Alamat Apps Script Development belum dipasang sebagai Secret Cloudflare.", requestId), 503, origin, allowedOrigin);
    }

    const params = new URLSearchParams();
    let action = "";
    if (incoming.pathname === "/api/v1/health") {
      action = "health";
    } else if (incoming.pathname === "/api/v1/public/works") {
      action = "public_works";
      for (const key of ["q", "category", "mood", "page", "pageSize"]) {
        const value = incoming.searchParams.get(key);
        if (value !== null) params.set(key, value.slice(0, key === "q" ? 160 : 80));
      }
    } else if (incoming.pathname.startsWith("/api/v1/public/works/")) {
      action = "public_work";
      const encodedId = incoming.pathname.slice("/api/v1/public/works/".length);
      let workId = "";
      try { workId = decodeURIComponent(encodedId); } catch {
        return jsonResponse(failure("VALIDATION_ERROR", "ID karya tidak valid.", requestId), 400, origin, allowedOrigin);
      }
      if (!workId || workId.length > 128 || workId.includes("/")) {
        return jsonResponse(failure("VALIDATION_ERROR", "ID karya tidak valid.", requestId), 400, origin, allowedOrigin);
      }
      params.set("id", workId);
    } else {
      return jsonResponse(failure("NOT_FOUND", "Rute API Development tidak ditemukan.", requestId), 404, origin, allowedOrigin);
    }

    let target;
    try {
      target = buildAppsScriptUrl(env.APPS_SCRIPT_DEV_URL, action, params);
      if (target.protocol !== "https:" || target.hostname !== "script.google.com") {
        return jsonResponse(failure("INVALID_UPSTREAM_URL", "Alamat Apps Script Development tidak valid.", requestId), 503, origin, allowedOrigin);
      }
    } catch {
      return jsonResponse(failure("INVALID_UPSTREAM_URL", "Alamat Apps Script Development tidak valid.", requestId), 503, origin, allowedOrigin);
    }

    const payload = await callAppsScript(target, requestId);
    const status = payload.ok ? 200 : (payload.error.code === "NOT_FOUND" ? 404 : 502);
    return jsonResponse(payload, status, origin, allowedOrigin);
  },
};
