const ALLOWED_ORIGINS = ["https://marelihulu88-byte.github.io"];
const COOKIE_NAME = "rt_admin_session";
const SESSION_DAYS = 7;
const ADMIN_USERNAME = "ptrtgtrp";

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin"
  };
}

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(origin)
    }
  });
}

function cookieValue(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const item = raw.split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
}

function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function toB64Url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toB64Url(new Uint8Array(digest));
}

async function passwordHash(password, saltBytes = randomBytes(16)) {
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    hash: "SHA-256",
    salt: saltBytes,
    iterations: 210000
  }, material, 256);
  return "pbkdf2$210000$" + toB64Url(saltBytes) + "$" + toB64Url(new Uint8Array(bits));
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2" || parts[1] !== "210000") return false;
  const salt = Uint8Array.from(atob(parts[2].replace(/-/g, "+").replace(/_/g, "/") + "===".slice((parts[2].length + 3) % 4)), c => c.charCodeAt(0));
  const candidate = await passwordHash(password, salt);
  const a = new TextEncoder().encode(candidate);
  const b = new TextEncoder().encode(stored);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function getAdmin(DB) {
  return await DB.prepare(
    "SELECT id, username, email, password_hash, display_name, role FROM users WHERE username = ? AND role = 'admin' LIMIT 1"
  ).bind(ADMIN_USERNAME).first();
}

async function currentAdmin(request, DB) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : cookieValue(request, COOKIE_NAME);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await DB.prepare(`
    SELECT u.id, u.username, u.email, u.display_name, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = ? AND s.expires_at > datetime('now') AND u.role = 'admin'
    LIMIT 1
  `).bind(tokenHash).first();
  return row || null;
}

function sessionCookie(token, maxAge) {
  return COOKIE_NAME + "=" + encodeURIComponent(token) +
    "; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=" + maxAge;
}

async function createSession(DB, userId) {
  const token = toB64Url(randomBytes(32));
  const tokenHash = await sha256(token);
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  await DB.prepare(
    "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, datetime('now', ?), CURRENT_TIMESTAMP)"
  ).bind(tokenHash, userId, "+" + SESSION_DAYS + " days").run();
  return { token, maxAge };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
      return new Response(JSON.stringify({ ok: false, error: "Origin tidak diizinkan" }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (!env.DB) return json({ ok: false, error: "Binding D1 DB belum tersedia" }, 500, origin);

    const url = new URL(request.url);
    const action = request.method === "GET"
      ? (url.searchParams.get("action") || "get_all")
      : "";

    try {
      if (request.method === "GET" && action === "health") {
        return json({ ok: true, service: "RuangTeduh API", database: "connected" }, 200, origin);
      }

      if (request.method === "GET" && action === "admin_status") {
        const admin = await getAdmin(env.DB);
        return json({ ok: true, adminExists: !!admin }, 200, origin);
      }

      if (request.method === "POST") {
        const body = await request.json();
        const postAction = body.action || "";
        const payload = body.payload || {};

        if (postAction === "admin_setup") {
          if (!env.ADMIN_SETUP_KEY) return json({ ok: false, error: "ADMIN_SETUP_KEY belum dipasang di Cloudflare" }, 503, origin);
          const existing = await getAdmin(env.DB);
          if (existing) return json({ ok: false, error: "Admin sudah dibuat. Gunakan login." }, 409, origin);
          if (payload.setupKey !== env.ADMIN_SETUP_KEY) return json({ ok: false, error: "Kunci setup salah" }, 403, origin);
          const password = String(payload.password || "");
          if (password.length < 12) return json({ ok: false, error: "Password minimal 12 karakter" }, 400, origin);
          const hash = await passwordHash(password);
          const id = "admin-" + toB64Url(randomBytes(12));
          await env.DB.prepare(
            "INSERT INTO users (id, username, email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?, 'admin', CURRENT_TIMESTAMP)"
          ).bind(id, ADMIN_USERNAME, "admin@ruangteduh.id", hash, "Penjaga Payung").run();
          const session = await createSession(env.DB, id);
          return new Response(JSON.stringify({ ok: true, token: session.token, user: { id, username: ADMIN_USERNAME, displayName: "Penjaga Payung", role: "admin" } }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": sessionCookie(session.token, session.maxAge) }
          });
        }

        if (postAction === "admin_login") {
          const username = String(payload.username || "").trim().toLowerCase();
          const password = String(payload.password || "");
          const admin = await getAdmin(env.DB);
          if (!admin || username !== ADMIN_USERNAME || !(await verifyPassword(password, admin.password_hash))) {
            return json({ ok: false, error: "Username atau password salah" }, 401, origin);
          }
          const session = await createSession(env.DB, admin.id);
          return new Response(JSON.stringify({ ok: true, token: session.token, user: { id: admin.id, username: admin.username, displayName: admin.display_name, role: "admin" } }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": sessionCookie(session.token, session.maxAge) }
          });
        }

        if (postAction === "admin_logout") {
          const auth = request.headers.get("Authorization") || "";
          const token = auth.startsWith("Bearer ") ? auth.slice(7) : cookieValue(request, COOKIE_NAME);
          if (token) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256(token)).run();
          return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": sessionCookie("", 0) }
          });
        }

        if (postAction === "admin_me") {
          const admin = await currentAdmin(request, env.DB);
          if (!admin) return json({ ok: false, error: "Sesi Admin tidak berlaku" }, 401, origin);
          return json({ ok: true, user: admin }, 200, origin);
        }

        return json({ ok: false, error: "Aksi belum diizinkan. Login Admin diperlukan." }, 401, origin);
      }

      if (request.method === "GET" && action === "get_all") {
        const admin = await currentAdmin(request, env.DB);
        if (!admin) return json({ ok: false, error: "Login Admin diperlukan" }, 401, origin);
        const row = await env.DB.prepare("SELECT data FROM app_state WHERE id = ?").bind("main").first();
        let state = {};
        try { state = row ? JSON.parse(row.data) : {}; } catch {}
        return json({
          ok: true,
          users: state.users || [],
          entries: state.entries || [],
          complaints: state.complaints || [],
          ownerProfile: state.ownerProfile || {},
          maintenance: state.maintenance || {},
          audioSettings: state.audioSettings || {}
        }, 200, origin);
      }

      return json({ ok: false, error: "Perintah tidak dikenal" }, 400, origin);
    } catch (error) {
      return json({ ok: false, error: "Kesalahan Worker", detail: error.message }, 500, origin);
    }
  }
};