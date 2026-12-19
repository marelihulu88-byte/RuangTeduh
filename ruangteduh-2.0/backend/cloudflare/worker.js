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
 *   GET  /api/v1/public/works/:workId
 *   POST /api/v1/auth/register | /login | /logout
 *   GET  /api/v1/auth/verify | /api/v1/account/me
 *
 * No D1 binding or production URL is used here.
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
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Accept, Content-Type, X-Requested-With";
    headers["Access-Control-Max-Age"] = "600";
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

function failure(code, message, requestId) {
  return { ok: false, error: { code, message }, requestId };
}


async function callAppsScriptPost(base, action, body, requestId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const target = new URL(base);
    if (target.protocol !== "https:" || target.hostname !== "script.google.com") {
      return failure("INVALID_UPSTREAM_URL", "Alamat Apps Script Development tidak valid.", requestId);
    }
    const response = await fetch(target.toString(), {
      method: "POST",
      redirect: "follow",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-Request-ID": requestId
      },
      body: JSON.stringify({ ...body, action }),
      signal: controller.signal
    });
    if (!response.ok) return failure("UPSTREAM_HTTP_ERROR", "Layanan akun Development tidak merespons dengan benar.", requestId);
    const text = await response.text();
    if (text.length > 100000) return failure("UPSTREAM_RESPONSE_TOO_LARGE", "Jawaban layanan akun terlalu besar.", requestId);
    let payload;
    try { payload = JSON.parse(text); } catch {
      return failure("UPSTREAM_INVALID_JSON", "Jawaban layanan akun tidak dapat dibaca.", requestId);
    }
    if (!payload || typeof payload.ok !== "boolean") {
      return failure("UPSTREAM_INVALID_ENVELOPE", "Format jawaban layanan akun tidak sesuai.", requestId);
    }
    return payload.ok
      ? { ok: true, data: payload.data, requestId: payload.requestId || requestId }
      : { ok: false, error: payload.error || { code: "AUTH_FAILED", message: "Permintaan akun gagal." }, requestId: payload.requestId || requestId };
  } catch (error) {
    const timedOut = error && error.name === "AbortError";
    return failure(timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
      timedOut ? "Layanan akun terlalu lama merespons." : "Tidak dapat menghubungi layanan akun Development.", requestId);
  } finally {
    clearTimeout(timeout);
  }
}

function readSessionCookie(request) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|;\s*)rt2_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

function authJsonResponse(payload, status, origin, allowedOrigin, extraHeaders = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin",
    ...extraHeaders
  };
  if (origin && allowedOrigin && origin === allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  return new Response(JSON.stringify(payload), { status, headers });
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
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Accept, Content-Type, X-Requested-With",
          "Access-Control-Max-Age": "600",
          "Vary": "Origin",
        },
      });
    }
    if (request.method !== "GET" && request.method !== "POST") {
      return jsonResponse(failure("METHOD_NOT_ALLOWED", "Metode permintaan tidak diizinkan.", requestId), 405, origin, allowedOrigin);
    }
    if (request.method === "POST" && origin !== allowedOrigin) {
      return jsonResponse(failure("ORIGIN_NOT_ALLOWED", "Permintaan perubahan akun harus berasal dari situs Development.", requestId), 403, origin, allowedOrigin);
    }
    if (!env.APPS_SCRIPT_DEV_URL) {
      return jsonResponse(failure("UPSTREAM_NOT_CONFIGURED", "Alamat Apps Script Development belum dipasang sebagai Secret Cloudflare.", requestId), 503, origin, allowedOrigin);
    }

    if (request.method === "POST") {
      let body;
      try {
        const raw = await request.text();
        if (raw.length > 1400000) return jsonResponse(failure("REQUEST_TOO_LARGE", "Permintaan terlalu besar.", requestId), 413, origin, allowedOrigin);
        body = raw ? JSON.parse(raw) : {};
      } catch {
        return jsonResponse(failure("INVALID_JSON", "Format permintaan tidak valid.", requestId), 400, origin, allowedOrigin);
      }
      const routeActions = {
        "/api/v1/auth/register": "register",
        "/api/v1/auth/login": "login",
        "/api/v1/auth/logout": "logout",
        "/api/v1/studio/drafts": "save_draft",
        "/api/v1/studio/drafts/delete": "delete_draft",
        "/api/v1/studio/drafts/submit": "submit_draft",
        "/api/v1/admin/moderation/decision": "decide_moderation",
        "/api/v1/account/notifications/read": "mark_notification_read",
        "/api/v1/account/profile": "save_profile",
        "/api/v1/works/comments": "add_comment",
        "/api/v1/works/rating": "rate_work",
        "/api/v1/comments/reports": "report_comment",
      };
      const followMatch = incoming.pathname.match(/^\/api\/v1\/authors\/([^/]+)\/follow$/);
      const commentMatch = incoming.pathname.match(/^\/api\/v1\/works\/([^/]+)\/comments$/);
      const ratingMatch = incoming.pathname.match(/^\/api\/v1\/works\/([^/]+)\/rating$/);
      const reportMatch = incoming.pathname.match(/^\/api\/v1\/comments\/([^/]+)\/reports$/);
      const deleteCommentMatch = incoming.pathname.match(/^\/api\/v1\/comments\/([^/]+)\/delete$/);
      const reportDecisionMatch = incoming.pathname.match(/^\/api\/v1\/admin\/reports\/([^/]+)\/decision$/);
      const action = routeActions[incoming.pathname] || (followMatch ? "set_author_follow" : commentMatch ? "add_comment" : ratingMatch ? "rate_work" : reportMatch ? "report_comment" : deleteCommentMatch ? "delete_comment" : reportDecisionMatch ? "decide_report" : "");
      if (commentMatch || ratingMatch) { try { body.workId = decodeURIComponent((commentMatch || ratingMatch)[1]); } catch { return jsonResponse(failure("VALIDATION_ERROR", "ID karya tidak valid.", requestId), 400, origin, allowedOrigin); } }
      if (reportMatch || deleteCommentMatch) { try { body.commentId = decodeURIComponent((reportMatch || deleteCommentMatch)[1]); } catch { return jsonResponse(failure("VALIDATION_ERROR", "ID komentar tidak valid.", requestId), 400, origin, allowedOrigin); } }
      if (reportDecisionMatch) { try { body.reportId = decodeURIComponent(reportDecisionMatch[1]); } catch { return jsonResponse(failure("VALIDATION_ERROR", "ID laporan tidak valid.", requestId), 400, origin, allowedOrigin); } }
      if (followMatch) {
        try { body.authorId = decodeURIComponent(followMatch[1]); } catch { return jsonResponse(failure("VALIDATION_ERROR", "ID penulis tidak valid.", requestId), 400, origin, allowedOrigin); }
        body.following = body.following !== false;
      }
      if (!action) return jsonResponse(failure("NOT_FOUND", "Rute API Development tidak ditemukan.", requestId), 404, origin, allowedOrigin);
      if (action === "register") body.verificationOrigin = allowedOrigin;
      if (["logout", "save_draft", "delete_draft", "submit_draft", "decide_moderation", "mark_notification_read", "save_profile", "set_author_follow", "add_comment", "rate_work", "report_comment", "decide_report", "delete_comment"].includes(action)) body.sessionToken = readSessionCookie(request);
      const payload = await callAppsScriptPost(env.APPS_SCRIPT_DEV_URL, action, body, requestId);
      if (!payload.ok) return authJsonResponse(payload, payload.error.code === "RATE_LIMITED" ? 429 : 400, origin, allowedOrigin);
      const headers = {};
      if (action === "login" && payload.data && payload.data.sessionToken) {
        headers["Set-Cookie"] = "rt2_session=" + encodeURIComponent(payload.data.sessionToken) + "; Path=/; Max-Age=604800; Secure; HttpOnly; SameSite=Strict";
        delete payload.data.sessionToken;
      }
      if (action === "logout") {
        headers["Set-Cookie"] = "rt2_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict";
      }
      return authJsonResponse(payload, 200, origin, allowedOrigin, headers);
    }

    const params = new URLSearchParams();
    let action = "";
    if (incoming.pathname === "/api/v1/health") {
      action = "health";
    } else if (incoming.pathname === "/api/v1/studio/work-status") {
      action = "my_work_status";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
    } else if (incoming.pathname === "/api/v1/studio/drafts") {
      action = "my_drafts";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
    } else if (incoming.pathname.startsWith("/api/v1/public/works/") && incoming.pathname.endsWith("/community")) {
      action = "public_community";
      const encoded = incoming.pathname.slice("/api/v1/public/works/".length, -"/community".length);
      let postId = ""; try { postId = decodeURIComponent(encoded); } catch { return jsonResponse(failure("VALIDATION_ERROR", "ID karya tidak valid.", requestId), 400, origin, allowedOrigin); }
      if (!postId || postId.length > 128 || postId.includes("/")) return jsonResponse(failure("VALIDATION_ERROR", "ID karya tidak valid.", requestId), 400, origin, allowedOrigin);
      params.set("postId", postId); const viewerToken = readSessionCookie(request); if (viewerToken) params.set("sessionToken", viewerToken);
    } else if (incoming.pathname === "/api/v1/admin/reports") {
      action = "admin_reports"; const token = readSessionCookie(request); if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin); params.set("sessionToken", token);
    } else if (incoming.pathname === "/api/v1/account/follows") {
      action = "my_follows";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
    } else if (incoming.pathname === "/api/v1/account/notifications") {
      action = "my_notifications";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
    } else if (incoming.pathname === "/api/v1/admin/moderation/queue") {
      action = "owner_moderation_queue";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
    } else if (incoming.pathname === "/api/v1/public/works") {
      action = "public_works";
      for (const key of ["q", "category", "mood", "page", "pageSize"]) {
        const value = incoming.searchParams.get(key);
        if (value !== null) params.set(key, value.slice(0, key === "q" ? 160 : 80));
      }
    } else if (incoming.pathname.startsWith("/api/v1/public/authors/")) {
      action = "public_author";
      const encodedId = incoming.pathname.slice("/api/v1/public/authors/".length);
      let authorId = "";
      try { authorId = decodeURIComponent(encodedId); } catch {
        return jsonResponse(failure("VALIDATION_ERROR", "ID profil tidak valid.", requestId), 400, origin, allowedOrigin);
      }
      if (!authorId || authorId.length > 128 || authorId.includes("/")) {
        return jsonResponse(failure("VALIDATION_ERROR", "ID profil tidak valid.", requestId), 400, origin, allowedOrigin);
      }
      params.set("id", authorId);
    } else if (incoming.pathname === "/api/v1/auth/verify") {
      action = "verify_email";
      const token = incoming.searchParams.get("token") || "";
      if (!token || token.length > 128) return jsonResponse(failure("VALIDATION_ERROR", "Token verifikasi tidak valid.", requestId), 400, origin, allowedOrigin);
      params.set("token", token);
    } else if (incoming.pathname === "/api/v1/account/me") {
      action = "account_me";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
    } else if (incoming.pathname === "/api/v1/account/profile") {
      action = "my_profile";
      const token = readSessionCookie(request);
      if (!token) return authJsonResponse(failure("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId), 401, origin, allowedOrigin);
      params.set("sessionToken", token);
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
    if (action === "account_me") {
      return authJsonResponse(payload, payload.ok ? 200 : 401, origin, allowedOrigin);
    }
    return jsonResponse(payload, status, origin, allowedOrigin);
  },
};
