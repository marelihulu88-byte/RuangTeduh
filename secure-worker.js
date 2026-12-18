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

async function currentUser(request, DB) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : cookieValue(request, "rt_user_session");
  if (!token) return null;
  const tokenHash = await sha256(token);
  return await DB.prepare(`
    SELECT u.id, u.username, u.email, u.display_name, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = ? AND s.expires_at > datetime('now') AND u.role = 'user'
    LIMIT 1
  `).bind(tokenHash).first();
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

 
async function authRateLimit(DB, request, action, identity) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const bucket = await sha256(action + "|" + ip + "|" + String(identity || "").toLowerCase());
  await DB.prepare(`
    INSERT INTO auth_rate_limits (bucket, attempts, window_started_at)
    VALUES (?, 1, unixepoch())
    ON CONFLICT(bucket) DO UPDATE SET
      attempts = CASE WHEN window_started_at <= unixepoch() - 900 THEN 1 ELSE attempts + 1 END,
      window_started_at = CASE WHEN window_started_at <= unixepoch() - 900 THEN unixepoch() ELSE window_started_at END
  `).bind(bucket).run();
  const row = await DB.prepare("SELECT attempts FROM auth_rate_limits WHERE bucket = ?").bind(bucket).first();
  return { blocked: Number(row && row.attempts || 0) > 10, bucket };
}
async function clearAuthRateLimit(DB, bucket) {
  await DB.prepare("DELETE FROM auth_rate_limits WHERE bucket = ?").bind(bucket).run();
}

function cleanText(value, max = 5000) {
  return String(value == null ? "" : value).trim().slice(0, max);
}
async function readState(DB) {
  const row = await DB.prepare("SELECT data FROM app_state WHERE id = ?").bind("main").first();
  try { return row ? JSON.parse(row.data) : {}; } catch { return {}; }
}
async function writeState(DB, state) {
  await DB.prepare(
    "INSERT INTO app_state (id, data, updated_at) VALUES ('main', ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = CURRENT_TIMESTAMP"
  ).bind(JSON.stringify(state)).run();
}
function mapPost(row, meta = {}) {
  return {
    id: row.id, title: row.title, category: row.type, mood: row.mood || "",
    visibility: row.visibility || "publik", chapter: meta.chapter || "",
    authorId: row.user_id || "admin-owner", authorName: meta.authorName || "Penjaga Payung",
    createdAt: row.created_at, mediaData: "", mediaName: "", mediaCaption: "",
    content: row.content || ""
  };
}
function mapReport(row) {
  let detail = {};
  try { detail = JSON.parse(row.reason || "{}"); } catch { detail = { message: row.reason || "" }; }
  return {
    id: row.id, sender: cleanText(detail.sender || "Anonim", 120),
    category: cleanText(detail.category || "Lainnya", 80),
    message: cleanText(detail.message || "", 3000),
    status: row.status === "resolved" ? "Selesai" : "Baru",
    createdAt: row.created_at
  };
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
        // Pastikan semua tabel yang dipakai aplikasi benar-benar tersedia.
        const requiredTables = ["users", "sessions", "posts", "comments", "favorites", "reports", "app_state", "auth_rate_limits"];
        for (const table of requiredTables) {
          await env.DB.prepare("SELECT 1 FROM " + table + " LIMIT 1").first();
        }
        return json({ ok: true, service: "RuangTeduh API", database: "connected", checked: true, tables: requiredTables }, 200, origin);
      }

      if (request.method === "GET" && action === "admin_status") {
        const admin = await getAdmin(env.DB);
        return json({ ok: true, adminExists: !!admin }, 200, origin);
      }

      if (request.method === "POST") {
        const body = await request.json();
        const postAction = body.action || "";
        const payload = body.payload || {};

        if (postAction === "user_register") {
          const displayName = cleanText(payload.displayName, 100);
          const email = cleanText(payload.email, 180).toLowerCase();
          const password = String(payload.password || "");
          if (!displayName) return json({ ok: false, error: "Nama wajib diisi." }, 400, origin);
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Format email tidak valid." }, 400, origin);
          if (password.length < 8 || password.length > 128) return json({ ok: false, error: "Kata sandi harus 8 sampai 128 karakter." }, 400, origin);
          const exists = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ? LIMIT 1").bind(email).first();
          if (exists) return json({ ok: false, error: "Email sudah terdaftar. Silakan masuk." }, 409, origin);
          const id = "usr-" + toB64Url(randomBytes(12));
          const hash = await passwordHash(password);
          await env.DB.prepare("INSERT INTO users (id, username, email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?, 'user', CURRENT_TIMESTAMP)").bind(id, email, email, hash, displayName).run();
          const session = await createSession(env.DB, id);
          return new Response(JSON.stringify({ ok: true, token: session.token, user: { id, username: email, email, displayName, role: "user" } }), {
            status: 201, headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": "rt_user_session=" + encodeURIComponent(session.token) + "; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=" + session.maxAge }
          });
        }

        if (postAction === "user_login") {
          const email = cleanText(payload.email, 180).toLowerCase();
          const password = String(payload.password || "");
          const rate = await authRateLimit(env.DB, request, "user_login", email);
          if (rate.blocked) return json({ ok: false, error: "Terlalu banyak percobaan. Coba lagi sekitar 15 menit." }, 429, origin);
          const user = await env.DB.prepare("SELECT id, username, email, password_hash, display_name, role FROM users WHERE lower(email) = ? AND role = 'user' LIMIT 1").bind(email).first();
          if (!user || !(await verifyPassword(password, user.password_hash))) return json({ ok: false, error: "Email atau kata sandi salah." }, 401, origin);
          await clearAuthRateLimit(env.DB, rate.bucket);
          const session = await createSession(env.DB, user.id);
          return new Response(JSON.stringify({ ok: true, token: session.token, user: { id: user.id, username: user.username, email: user.email, displayName: user.display_name, role: "user" } }), {
            status: 200, headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": "rt_user_session=" + encodeURIComponent(session.token) + "; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=" + session.maxAge }
          });
        }

        if (postAction === "user_me") {
          const user = await currentUser(request, env.DB);
          if (!user) return json({ ok: false, error: "Sesi pengguna tidak berlaku." }, 401, origin);
          return json({ ok: true, user }, 200, origin);
        }

        if (postAction === "user_logout") {
          const auth = request.headers.get("Authorization") || "";
          const token = auth.startsWith("Bearer ") ? auth.slice(7) : cookieValue(request, "rt_user_session");
          if (token) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256(token)).run();
          return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": "rt_user_session=; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=0" } });
        }

        if (postAction === "admin_setup") {
          const rate = await authRateLimit(env.DB, request, "admin_setup", ADMIN_USERNAME);
          if (rate.blocked) return json({ ok: false, error: "Terlalu banyak percobaan setup. Coba lagi sekitar 15 menit." }, 429, origin);
          const existing = await getAdmin(env.DB);
          if (existing) return json({ ok: false, error: "Admin sudah dibuat. Gunakan login." }, 409, origin);
          if (!env.ADMIN_INITIAL_PASSWORD) return json({ ok: false, error: "Secret ADMIN_INITIAL_PASSWORD belum dipasang di Cloudflare." }, 503, origin);
          const password = String(payload.password || "");
          if (password.length < 8 || password.length > 128) return json({ ok: false, error: "Kata sandi harus 8 sampai 128 karakter." }, 400, origin);
          if (password !== env.ADMIN_INITIAL_PASSWORD) return json({ ok: false, error: "Kata sandi tidak cocok dengan pengaturan awal Cloudflare." }, 403, origin);
          const hash = await passwordHash(password);
          const id = "admin-" + toB64Url(randomBytes(12));
          await env.DB.prepare(
            "INSERT INTO users (id, username, email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?, 'admin', CURRENT_TIMESTAMP)"
          ).bind(id, ADMIN_USERNAME, "admin@ruangteduh.id", hash, "Penjaga Payung").run();
          await clearAuthRateLimit(env.DB, rate.bucket);
          const session = await createSession(env.DB, id);
          return new Response(JSON.stringify({ ok: true, token: session.token, user: { id, username: ADMIN_USERNAME, displayName: "Penjaga Payung", role: "admin" } }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": sessionCookie(session.token, session.maxAge) }
          });
        }

        if (postAction === "admin_login") {
          const username = String(payload.username || "").trim().toLowerCase();
          const password = String(payload.password || "");
          const rate = await authRateLimit(env.DB, request, "admin_login", username || ADMIN_USERNAME);
          if (rate.blocked) return json({ ok: false, error: "Terlalu banyak percobaan login. Coba lagi sekitar 15 menit." }, 429, origin);
          const admin = await getAdmin(env.DB);
          if (!admin || username !== ADMIN_USERNAME || !(await verifyPassword(password, admin.password_hash))) {
            return json({ ok: false, error: "Username atau password salah" }, 401, origin);
          }
          await clearAuthRateLimit(env.DB, rate.bucket);
          const session = await createSession(env.DB, admin.id);
          return new Response(JSON.stringify({ ok: true, token: session.token, user: { id: admin.id, username: admin.username, displayName: admin.display_name, role: "admin" } }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin), "Set-Cookie": sessionCookie(session.token, session.maxAge) }
          });
        }

        if (postAction === "admin_change_password") {
          const admin = await currentAdmin(request, env.DB);
          if (!admin) return json({ ok: false, error: "Login Admin diperlukan." }, 401, origin);
          const currentPassword = String(payload.currentPassword || "");
          const newPassword = String(payload.newPassword || "");
          const record = await getAdmin(env.DB);
          if (!record || !(await verifyPassword(currentPassword, record.password_hash))) {
            return json({ ok: false, error: "Kata sandi lama tidak benar." }, 403, origin);
          }
          if (newPassword.length < 8 || newPassword.length > 128) {
            return json({ ok: false, error: "Kata sandi baru harus 8 sampai 128 karakter." }, 400, origin);
          }
          const hash = await passwordHash(newPassword);
          await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'admin'").bind(hash, admin.id).run();
          const auth = request.headers.get("Authorization") || "";
          const token = auth.startsWith("Bearer ") ? auth.slice(7) : cookieValue(request, COOKIE_NAME);
          const currentTokenHash = token ? await sha256(token) : "";
          await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?").bind(admin.id, currentTokenHash).run();
          return json({ ok: true }, 200, origin);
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

        // Pengunjung hanya boleh mengirim pengaduan; tidak dapat membaca atau mengubah data.
        if (postAction === "complaint") {
          const sender = cleanText(payload.sender || "Anonim", 120);
          const category = cleanText(payload.category || "Lainnya", 80);
          const message = cleanText(payload.message, 3000);
          if (message.length < 5) return json({ ok: false, error: "Isi pengaduan terlalu pendek." }, 400, origin);
          const requestedId = cleanText(payload.id, 100);
          const id = requestedId && /^cmp-[a-zA-Z0-9_-]+$/.test(requestedId)
            ? requestedId
            : "cmp-" + toB64Url(randomBytes(12));
          const reason = JSON.stringify({ sender, category, message });
          await env.DB.prepare(
            "INSERT INTO reports (id, user_id, post_id, reason, status, created_at) VALUES (?, NULL, NULL, ?, 'open', CURRENT_TIMESTAMP)"
          ).bind(id, reason).run();
          return json({ ok: true, id }, 201, origin);
        }

        // Semua aksi di bawah ini hanya boleh dilakukan Admin yang sudah login.
        const admin = await currentAdmin(request, env.DB);
        if (!admin) return json({ ok: false, error: "Login Admin diperlukan." }, 401, origin);

        if (postAction === "save_entry") {
          const id = cleanText(payload.id, 100);
          const title = cleanText(payload.title, 180);
          const content = cleanText(payload.content, 30000);
          const category = cleanText(payload.category, 40);
          const mood = cleanText(payload.mood, 60);
          const visibility = payload.visibility === "privat" ? "privat" : "publik";
          const chapter = cleanText(payload.chapter, 180);
          if (!id || !title || content.length < 1) return json({ ok: false, error: "Judul dan isi tulisan wajib diisi." }, 400, origin);
          await env.DB.prepare(`
            INSERT INTO posts (id, user_id, type, title, content, mood, is_anonymous, visibility, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'approved', COALESCE((SELECT created_at FROM posts WHERE id = ?), CURRENT_TIMESTAMP), CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET type=excluded.type, title=excluded.title, content=excluded.content, mood=excluded.mood, visibility=excluded.visibility, updated_at=CURRENT_TIMESTAMP
          `).bind(id, admin.id, category, title, content, mood, visibility, id).run();
          const state = await readState(env.DB);
          state.entryMeta = state.entryMeta || {};
          state.entryMeta[id] = { chapter, authorName: cleanText(payload.authorName, 100) || "Penjaga Payung" };
          await writeState(env.DB, state);
          return json({ ok: true, id }, 200, origin);
        }

        if (postAction === "delete_entry") {
          const id = cleanText(payload.id, 100);
          if (!id) return json({ ok: false, error: "ID tulisan tidak valid." }, 400, origin);
          await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(id).run();
          return json({ ok: true }, 200, origin);
        }

        if (postAction === "update_complaint") {
          const id = cleanText(payload.id, 100);
          const status = payload.status === "Selesai" ? "resolved" : "open";
          await env.DB.prepare("UPDATE reports SET status = ? WHERE id = ?").bind(status, id).run();
          return json({ ok: true }, 200, origin);
        }

        if (postAction === "delete_complaint") {
          const id = cleanText(payload.id, 100);
          await env.DB.prepare("DELETE FROM reports WHERE id = ?").bind(id).run();
          return json({ ok: true }, 200, origin);
        }

        if (postAction === "update_maintenance" || postAction === "update_owner_profile" || postAction === "update_audio_settings") {
          const state = await readState(env.DB);
          if (postAction === "update_maintenance") {
            state.maintenance = {
              active: !!payload.active,
              message: cleanText(payload.message, 1000),
              eta: cleanText(payload.eta, 100)
            };
          } else if (postAction === "update_owner_profile") {
            state.ownerProfile = {
              displayName: cleanText(payload.displayName, 100),
              contactEmail: cleanText(payload.contactEmail, 180),
              contactWhatsapp: cleanText(payload.contactWhatsapp, 40)
            };
          } else {
            state.audioSettings = {
              mode: payload.mode === "custom" ? "custom" : "preset",
              presetId: cleanText(payload.presetId, 80),
              customUrl: cleanText(payload.customUrl, 1000),
              customName: cleanText(payload.customName, 120),
              mixRain: !!payload.mixRain,
              volume: Math.max(0, Math.min(1, Number(payload.volume) || 0))
            };
          }
          await writeState(env.DB, state);
          return json({ ok: true }, 200, origin);
        }

        return json({ ok: false, error: "Aksi tidak dikenal atau belum didukung." }, 400, origin);
      }

      if (request.method === "GET" && action === "public_entries") {
        const [result, state] = await Promise.all([
          env.DB.prepare("SELECT id, user_id, type, title, content, mood, visibility, status, created_at, updated_at FROM posts WHERE status = 'approved' AND visibility = 'publik' ORDER BY created_at DESC LIMIT 200").all(),
          readState(env.DB)
        ]);
        return json({ ok: true, entries: (result.results || []).map(row => mapPost(row, (state.entryMeta || {})[row.id] || {})) }, 200, origin);
      }

      if (request.method === "GET" && action === "get_all") {
        const admin = await currentAdmin(request, env.DB);
        if (!admin) return json({ ok: false, error: "Login Admin diperlukan" }, 401, origin);
        const [posts, reports, users, state] = await Promise.all([
          env.DB.prepare("SELECT id, user_id, type, title, content, mood, visibility, status, created_at, updated_at FROM posts ORDER BY created_at DESC LIMIT 500").all(),
          env.DB.prepare("SELECT id, reason, status, created_at FROM reports ORDER BY created_at DESC LIMIT 500").all(),
          env.DB.prepare("SELECT id, username, email, display_name, role, created_at FROM users WHERE role = 'user' ORDER BY created_at DESC LIMIT 500").all(),
          readState(env.DB)
        ]);
        return json({
          ok: true, users: (users.results || []).map(user => ({ id: user.id, username: user.username, email: user.email, displayName: user.display_name, role: user.role, provider: "email", createdAt: user.created_at })),
          entries: (posts.results || []).map(row => mapPost(row, (state.entryMeta || {})[row.id] || {})),
          complaints: (reports.results || []).map(mapReport),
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