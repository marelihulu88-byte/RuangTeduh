/**
 * RUANGTEDUH 2.0 — DEVELOPMENT DATABASE BOOTSTRAP
 *
 * Creates/validates an isolated DEVELOPMENT spreadsheet only.
 * Includes read-only public routes and Development-only account routes.
 * No existing rows are cleared or deleted.
 *
 * Required Script Properties:
 *   RT2_ENV = development
 *   RT2_DEV_SPREADSHEET_ID = ID of a spreadsheet named exactly
 *                            DATABASE RUANGTEDUH DEV
 */
const RT2_BOOTSTRAP = Object.freeze({
  environment: "development",
  requiredSpreadsheetName: "DATABASE RUANGTEDUH DEV",
  timezone: "Asia/Jakarta",
  schemaVersion: "2.0-dev-1",
});

const RT2_SCHEMA = Object.freeze({
  USERS: ["id", "username", "email", "password_hash", "display_name", "role", "created_at", "status"],
  SESSIONS: ["token_hash", "user_id", "expires_at", "created_at"],
  POSTS: ["id", "user_id", "type", "title", "content", "mood", "visibility", "status", "chapter", "author_name", "created_at", "updated_at"],
  COMPLAINTS: ["id", "sender", "category", "message", "status", "created_at"],
  APP_SETTINGS: ["key", "value", "updated_at"],
  LOGIN_ATTEMPTS: ["key", "attempts", "window_started_at"],
  AUTHOR_PROFILES: ["id", "user_id", "pen_name", "avatar_url", "bio", "visibility", "created_at", "updated_at"],
  USER_PREFERENCES: ["user_id", "atmosphere", "audio_preferences", "privacy_json", "updated_at"],
  POST_CATEGORIES: ["id", "name", "slug", "active", "created_at", "updated_at"],
  POST_CHAPTERS: ["id", "post_id", "chapter_number", "title", "content", "created_at", "updated_at"],
  POST_REVISIONS: ["id", "post_id", "editor_id", "revision_number", "content_json", "created_at"],
  POST_MODERATION: ["id", "post_id", "revision_id", "reviewer_id", "decision", "note", "created_at"],
  POST_MEDIA: ["id", "post_id", "owner_id", "storage_key", "media_type", "status", "created_at"],
  COMMENTS: ["id", "post_id", "user_id", "parent_id", "content", "status", "created_at", "updated_at"],
  POST_RATINGS: ["id", "post_id", "user_id", "stars", "updated_at"],
  FOLLOWS: ["id", "follower_user_id", "followed_user_id", "created_at"],
  REPORTS: ["id", "reporter_id", "target_type", "target_id", "reason", "status", "reviewed_by", "reviewed_at", "created_at"],
  USER_FAVORITES: ["id", "user_id", "post_id", "created_at"],
  BOOKMARKS: ["id", "user_id", "post_id", "chapter_id", "position_json", "updated_at"],
  READING_HISTORY: ["id", "user_id", "post_id", "last_read_at"],
  PERSONAL_COLLECTIONS: ["id", "user_id", "name", "visibility", "created_at", "updated_at"],
  COLLECTION_ITEMS: ["id", "collection_id", "post_id", "added_at"],
  NOTIFICATIONS: ["id", "user_id", "type", "payload_json", "read_at", "created_at"],
  MOOD_OF_DAY: ["id", "date", "quote", "atmosphere", "reflection", "recommended_post_id", "status", "created_at", "updated_at"],
  AUDIO_PRESETS: ["id", "name", "source_type", "source_reference", "license_status", "attribution", "allowed_territories", "review_at", "active"],
  AUDIT_LOGS: ["id", "actor_id", "action", "target_type", "target_id", "metadata_json", "created_at"],
  BACKUP_LOGS: ["id", "environment", "status", "location_reference", "created_at", "verified_at"],
  SYSTEM_EVENTS: ["id", "severity", "event_type", "safe_metadata_json", "created_at"],
});

/** Run once after setting the two Script Properties. */
function setupDevelopmentDatabase() {
  const spreadsheet = getDevelopmentSpreadsheet_();
  const names = Object.keys(RT2_SCHEMA);

  names.forEach(function (name) {
    let sheet = spreadsheet.getSheetByName(name);
    if (!sheet) sheet = spreadsheet.insertSheet(name);

    const headers = RT2_SCHEMA[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    } else {
      assertExactHeaders_(sheet, headers);
    }

    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setBackground("#26364A")
      .setFontColor("#F5F0E8")
      .setFontWeight("bold")
      .setWrap(true);
    sheet.setRowHeight(1, 34);
    headers.forEach(function (_, index) {
      if (sheet.getColumnWidth(index + 1) < 120) sheet.setColumnWidth(index + 1, 150);
    });
  });

  spreadsheet.setSpreadsheetTimeZone(RT2_BOOTSTRAP.timezone);
  spreadsheet.setSpreadsheetLocale("id_ID");
  const result = getDevelopmentDatabaseStatus();
  result.createdOrValidated = names.length;
  result.schemaVersion = RT2_BOOTSTRAP.schemaVersion;
  return result;
}

/** Read-only validation; never returns spreadsheet cell contents. */
function getDevelopmentDatabaseStatus() {
  const spreadsheet = getDevelopmentSpreadsheet_();
  const tabs = Object.keys(RT2_SCHEMA).map(function (name) {
    const sheet = spreadsheet.getSheetByName(name);
    if (!sheet) return { name: name, exists: false, columns: 0, dataRows: 0, headersValid: false };
    const headers = RT2_SCHEMA[name];
    let valid = false;
    if (sheet.getLastRow() > 0) {
      const actual = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
      valid = headers.every(function (header, index) { return String(actual[index]) === header; });
    }
    return {
      name: name,
      exists: true,
      columns: sheet.getLastColumn(),
      dataRows: Math.max(0, sheet.getLastRow() - 1),
      headersValid: valid,
    };
  });
  return {
    ok: tabs.every(function (tab) { return tab.exists && tab.headersValid; }),
    environment: RT2_BOOTSTRAP.environment,
    spreadsheetName: spreadsheet.getName(),
    timezone: RT2_BOOTSTRAP.timezone,
    expectedTabs: Object.keys(RT2_SCHEMA).length,
    existingTabs: tabs.filter(function (tab) { return tab.exists; }).length,
    invalidTabs: tabs.filter(function (tab) { return !tab.exists || !tab.headersValid; }).map(function (tab) { return tab.name; }),
    tabs: tabs,
  };
}

function getDevelopmentSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  const environment = String(properties.getProperty("RT2_ENV") || "").trim();
  const spreadsheetId = String(properties.getProperty("RT2_DEV_SPREADSHEET_ID") || "").trim();
  if (environment !== RT2_BOOTSTRAP.environment) throw new Error("Dibatalkan: RT2_ENV wajib bernilai development.");
  if (!spreadsheetId) throw new Error("RT2_DEV_SPREADSHEET_ID belum diisi pada Script Properties.");

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  if (spreadsheet.getName() !== RT2_BOOTSTRAP.requiredSpreadsheetName) {
    throw new Error('Dibatalkan: spreadsheet harus bernama tepat "DATABASE RUANGTEDUH DEV". Tidak ada perubahan dilakukan.');
  }
  return spreadsheet;
}

function assertExactHeaders_(sheet, expected) {
  const actual = sheet.getRange(1, 1, 1, expected.length).getValues()[0];
  const matches = expected.every(function (header, index) { return String(actual[index]) === header; });
  if (!matches) throw new Error("Header tab " + sheet.getName() + " tidak cocok. Tab tidak diubah; periksa header secara manual.");
}

/**
 * Development-only health endpoint.
 * GET ?action=health
 * Read-only: validates the isolated Development spreadsheet and schema.
 * This endpoint is not deployed by this commit.
 */
function doGet(e) {
  const requestId = Utilities.getUuid();
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || "health").trim().toLowerCase();
    if (action === "public_works") {
      return handlePublicWorks_(params, requestId);
    }
    if (action === "public_work") {
      return handlePublicWork_(params, requestId);
    }
    if (action === "public_author") {
      return handlePublicAuthor_(params, requestId);
    }
    if (action === "verify_email") {
      return handleVerifyEmail_(params, requestId);
    }
    if (action === "account_me") {
      return handleAccountMe_(params, requestId);
    }
    if (action === "my_profile") {
      return handleMyProfile_(params, requestId);
    }
    if (action === "my_drafts") {
      return handleMyDrafts_(params, requestId);
    }
    if (action === "my_work_status") {
      return handleMyWorkStatus_(params, requestId);
    }
    if (action === "owner_moderation_queue") {
      return handleOwnerModerationQueue_(params, requestId);
    }
    if (action === "my_notifications") {
      return handleMyNotifications_(params, requestId);
    }
    if (action === "my_follows") {
      return handleMyFollows_(params, requestId);
    }
    if (action === "public_community") return handlePublicCommunity_(params, requestId);
    if (action === "admin_reports") return handleAdminReports_(params, requestId);

    if (action !== "health") {
      return jsonResponse_({
        ok: false,
        error: { code: "NOT_FOUND", message: "Rute Development tidak ditemukan." },
        requestId: requestId,
      });
    }

    // Lightweight health check: verify only the isolated spreadsheet can be opened.
    // Full 28-tab/header validation remains available through
    // getDevelopmentDatabaseStatus() and tampilkanStatusDatabaseDevelopment().
    const spreadsheet = getDevelopmentSpreadsheet_();
    return jsonResponse_({
      ok: true,
      data: {
        service: "RuangTeduh 2.0 Development API",
        environment: RT2_BOOTSTRAP.environment,
        schemaVersion: RT2_BOOTSTRAP.schemaVersion,
        database: {
          connected: true,
          name: spreadsheet.getName(),
          expectedTabs: Object.keys(RT2_SCHEMA).length,
          schemaCheck: "not_performed_by_health",
        },
        checkedAt: new Date().toISOString(),
      },
      requestId: requestId,
    });
  } catch (error) {
    console.error("Development health check failed", {
      requestId: requestId,
      message: String(error && error.message ? error.message : error),
    });
    return jsonResponse_({
      ok: false,
      error: {
        code: "HEALTH_CHECK_FAILED",
        message: "Pemeriksaan layanan Development gagal. Periksa konfigurasi proyek.",
      },
      requestId: requestId,
    });
  }
}

/** JSON response helper for Apps Script ContentService. */
function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Run from the editor to inspect the health payload without deploying a web app. */
function tampilkanStatusDatabaseDevelopment() {
  const status = getDevelopmentDatabaseStatus();
  Logger.log(JSON.stringify({
    ok: status.ok,
    environment: status.environment,
    spreadsheetName: status.spreadsheetName,
    expectedTabs: status.expectedTabs,
    existingTabs: status.existingTabs,
    invalidTabs: status.invalidTabs,
    tabs: status.tabs,
  }, null, 2));
}


/**
 * Public, read-only list of works.
 * Only rows explicitly marked visibility=public AND status=published are returned.
 * Query parameters: q, category, mood, page, pageSize.
 * Does not expose author email, user IDs, drafts, or private works.
 */
function handlePublicWorks_(params, requestId) {
  try {
    const spreadsheet = getDevelopmentSpreadsheet_();
    const sheet = spreadsheet.getSheetByName("POSTS");
    if (!sheet || sheet.getLastRow() < 2) {
      return jsonResponse_({
        ok: true,
        data: { items: [], pagination: { page: 1, pageSize: 12, total: 0, hasMore: false } },
        requestId: requestId,
      });
    }

    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(function (value) { return String(value); });
    const index = {};
    headers.forEach(function (header, position) { index[header] = position; });

    var profileByUser = {};
    var profileSheet = spreadsheet.getSheetByName("AUTHOR_PROFILES");
    if (profileSheet && profileSheet.getLastRow() > 1) {
      var profileValues = profileSheet.getDataRange().getValues();
      var profileIndex = {};
      profileValues[0].map(String).forEach(function(header, position) { profileIndex[header] = position; });
      profileValues.slice(1).forEach(function(profileRow) {
        if (String(profileRow[profileIndex.visibility] || "").toLowerCase() === "public") {
          profileByUser[String(profileRow[profileIndex.user_id] || "")] = {
            id: String(profileRow[profileIndex.id] || ""),
            penName: String(profileRow[profileIndex.pen_name] || ""),
            bio: String(profileRow[profileIndex.bio] || ""),
            avatarUrl: String(profileRow[profileIndex.avatar_url] || "")
          };
        }
      });
    }

    var rows = values.slice(1).filter(function (row) {
      return String(row[index.visibility] || "").trim().toLowerCase() === "public" &&
        String(row[index.status] || "").trim().toLowerCase() === "published";
    }).map(function (row) {
      var content = String(row[index.content] || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      return {
        id: String(row[index.id] || ""),
        title: String(row[index.title] || ""),
        summary: content.length > 180 ? content.slice(0, 177) + "..." : content,
        category: String(row[index.type] || ""),
        mood: String(row[index.mood] || ""),
        authorPenName: String((profileByUser[String(row[index.user_id] || "")] || {}).penName || row[index.author_name] || ""),
        authorId: String((profileByUser[String(row[index.user_id] || "")] || {}).id || ""),
        authorBio: String((profileByUser[String(row[index.user_id] || "")] || {}).bio || ""),
        authorAvatarUrl: String((profileByUser[String(row[index.user_id] || "")] || {}).avatarUrl || ""),
        publishedAt: row[index.created_at] instanceof Date
          ? row[index.created_at].toISOString()
          : String(row[index.created_at] || ""),
      };
    }).filter(function (work) { return work.id && work.title; });

    var q = String(params.q || "").trim().toLowerCase();
    var category = String(params.category || "").trim().toLowerCase();
    var mood = String(params.mood || "").trim().toLowerCase();
    if (q) rows = rows.filter(function (work) {
      return [work.title, work.summary, work.authorPenName].join(" ").toLowerCase().indexOf(q) !== -1;
    });
    if (category) rows = rows.filter(function (work) { return work.category.toLowerCase() === category; });
    if (mood) rows = rows.filter(function (work) { return work.mood.toLowerCase() === mood; });

    rows.sort(function (a, b) { return String(b.publishedAt).localeCompare(String(a.publishedAt)); });
    var total = rows.length;
    var page = Math.max(1, parseInt(params.page, 10) || 1);
    var pageSize = Math.min(50, Math.max(1, parseInt(params.pageSize, 10) || 12));
    var start = (page - 1) * pageSize;
    var items = rows.slice(start, start + pageSize);

    return jsonResponse_({
      ok: true,
      data: {
        items: items,
        pagination: { page: page, pageSize: pageSize, total: total, hasMore: start + items.length < total },
      },
      requestId: requestId,
    });
  } catch (error) {
    console.error("Public works read failed", {
      requestId: requestId,
      message: String(error && error.message ? error.message : error),
    });
    return jsonResponse_({
      ok: false,
      error: { code: "PUBLIC_READ_FAILED", message: "Daftar karya publik Development gagal dibaca." },
      requestId: requestId,
    });
  }
}


/**
 * Public author profile. Only profiles explicitly marked public are exposed.
 * Author profile ID is the public opaque identifier; user_id is never returned.
 */
function handlePublicAuthor_(params, requestId) {
  try {
    var profileId = String(params.id || "").trim();
    if (!profileId || profileId.length > 128) {
      return jsonResponse_({ ok: false, error: { code: "VALIDATION_ERROR", message: "ID profil tidak valid." }, requestId: requestId });
    }
    var ss = getDevelopmentSpreadsheet_();
    var profileSheet = ss.getSheetByName("AUTHOR_PROFILES");
    var postsSheet = ss.getSheetByName("POSTS");
    if (!profileSheet || profileSheet.getLastRow() < 2 || !postsSheet || postsSheet.getLastRow() < 2) {
      return jsonResponse_({ ok: false, error: { code: "NOT_FOUND", message: "Profil penulis tidak ditemukan." }, requestId: requestId });
    }
    var profileValues = profileSheet.getDataRange().getValues();
    var ph = headerMap_(profileValues[0].map(String));
    var profileRow = null;
    for (var i = 1; i < profileValues.length; i++) {
      if (String(profileValues[i][ph.id] || "") === profileId &&
          String(profileValues[i][ph.visibility] || "").toLowerCase() === "public") {
        profileRow = profileValues[i]; break;
      }
    }
    if (!profileRow) return jsonResponse_({ ok: false, error: { code: "NOT_FOUND", message: "Profil penulis tidak ditemukan." }, requestId: requestId });
    var userId = String(profileRow[ph.user_id] || "");
    var postValues = postsSheet.getDataRange().getValues();
    var ix = headerMap_(postValues[0].map(String));
    var works = postValues.slice(1).filter(function(row) {
      return String(row[ix.user_id] || "") === userId &&
        String(row[ix.visibility] || "").toLowerCase() === "public" &&
        String(row[ix.status] || "").toLowerCase() === "published";
    }).map(function(row) {
      var content = String(row[ix.content] || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      var date = row[ix.created_at];
      return {
        id: String(row[ix.id] || ""),
        title: String(row[ix.title] || ""),
        summary: content.length > 180 ? content.slice(0, 177) + "..." : content,
        category: String(row[ix.type] || ""),
        mood: String(row[ix.mood] || ""),
        publishedAt: date instanceof Date ? date.toISOString() : String(date || "")
      };
    }).filter(function(item) { return item.id && item.title; });
    works.sort(function(a,b) { return String(b.publishedAt).localeCompare(String(a.publishedAt)); });
    return jsonResponse_({
      ok: true,
      data: {
        id: profileId,
        penName: String(profileRow[ph.pen_name] || "Penulis RuangTeduh"),
        bio: String(profileRow[ph.bio] || ""),
        avatarUrl: String(profileRow[ph.avatar_url] || ""),
        coverUrl: getAuthorCoverUrl_(ss, userId) || "",
        publishedWorksCount: works.length,
        works: works
      },
      requestId: requestId
    });
  } catch (error) {
    console.error("Public author read failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return jsonResponse_({ ok: false, error: { code: "PUBLIC_READ_FAILED", message: "Profil penulis gagal dibaca." }, requestId: requestId });
  }
}


/**
 * Public, read-only detail for one published public work.
 * Query parameter: id.
 * Never returns private/draft/pending work or account contact information.
 */
function handlePublicWork_(params, requestId) {
  try {
    var workId = String(params.id || "").trim();
    if (!workId || workId.length > 128) {
      return jsonResponse_({
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "ID karya tidak valid." },
        requestId: requestId,
      });
    }

    var spreadsheet = getDevelopmentSpreadsheet_();
    var postsSheet = spreadsheet.getSheetByName("POSTS");
    if (!postsSheet || postsSheet.getLastRow() < 2) {
      return jsonResponse_({
        ok: false,
        error: { code: "NOT_FOUND", message: "Karya publik tidak ditemukan." },
        requestId: requestId,
      });
    }

    var postValues = postsSheet.getDataRange().getValues();
    var postHeaders = postValues[0].map(function (value) { return String(value); });
    var postIndex = {};
    postHeaders.forEach(function (header, position) { postIndex[header] = position; });

    var row = null;
    for (var i = 1; i < postValues.length; i++) {
      if (String(postValues[i][postIndex.id] || "") === workId) {
        row = postValues[i];
        break;
      }
    }

    if (!row ||
        String(row[postIndex.visibility] || "").trim().toLowerCase() !== "public" ||
        String(row[postIndex.status] || "").trim().toLowerCase() !== "published") {
      return jsonResponse_({
        ok: false,
        error: { code: "NOT_FOUND", message: "Karya publik tidak ditemukan." },
        requestId: requestId,
      });
    }

    var chapters = [];
    var chaptersSheet = spreadsheet.getSheetByName("POST_CHAPTERS");
    if (chaptersSheet && chaptersSheet.getLastRow() > 1) {
      var chapterValues = chaptersSheet.getDataRange().getValues();
      var chapterHeaders = chapterValues[0].map(function (value) { return String(value); });
      var chapterIndex = {};
      chapterHeaders.forEach(function (header, position) { chapterIndex[header] = position; });

      chapters = chapterValues.slice(1).filter(function (chapterRow) {
        return String(chapterRow[chapterIndex.post_id] || "") === workId;
      }).map(function (chapterRow) {
        return {
          id: String(chapterRow[chapterIndex.id] || ""),
          number: Number(chapterRow[chapterIndex.chapter_number]) || 0,
          title: String(chapterRow[chapterIndex.title] || ""),
          content: String(chapterRow[chapterIndex.content] || ""),
        };
      }).sort(function (a, b) { return a.number - b.number; });
    }

    var fullContent = String(row[postIndex.content] || "");
    var result = {
      id: String(row[postIndex.id] || ""),
      title: String(row[postIndex.title] || ""),
      category: String(row[postIndex.type] || ""),
      mood: String(row[postIndex.mood] || ""),
      authorPenName: String(row[postIndex.author_name] || ""),
      content: fullContent,
      chapters: chapters,
      publishedAt: row[postIndex.created_at] instanceof Date
        ? row[postIndex.created_at].toISOString()
        : String(row[postIndex.created_at] || ""),
    };

    return jsonResponse_({ ok: true, data: result, requestId: requestId });
  } catch (error) {
    console.error("Public work detail read failed", {
      requestId: requestId,
      message: String(error && error.message ? error.message : error),
    });
    return jsonResponse_({
      ok: false,
      error: { code: "PUBLIC_READ_FAILED", message: "Detail karya publik Development gagal dibaca." },
      requestId: requestId,
    });
  }
}


/* ============================================================
   AUTHENTICATION — DEVELOPMENT ONLY
   Email verification, password hashing, server-side sessions.
   No role can be selected by the registrant.
   ============================================================ */

const RT2_AUTH = Object.freeze({
  passwordIterations: 12000,
  sessionDays: 7,
  verificationMinutes: 30,
  maxLoginAttempts: 5,
  loginWindowMinutes: 15
});

function doPost(e) {
  var requestId = Utilities.getUuid();
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
    var action = String(body.action || "").trim().toLowerCase();
    if (action === "register") return handleRegister_(body, requestId);
    if (action === "login") return handleLogin_(body, requestId);
    if (action === "logout") return handleLogout_(body, requestId);
    if (action === "save_draft") return handleSaveDraft_(body, requestId);
    if (action === "submit_draft") return handleSubmitDraft_(body, requestId);
    if (action === "decide_moderation") return handleOwnerModerationDecision_(body, requestId);
    if (action === "mark_notification_read") return handleMarkNotificationRead_(body, requestId);
    if (action === "save_profile") return handleSaveMyProfile_(body, requestId);
    if (action === "set_author_follow") return handleSetAuthorFollow_(body, requestId);
    if (action === "delete_draft") return handleDeleteDraft_(body, requestId);
    if (action === "add_comment") return handleAddComment_(body, requestId);
    if (action === "delete_comment") return handleDeleteComment_(body, requestId);
    if (action === "rate_work") return handleRateWork_(body, requestId);
    if (action === "report_comment") return handleReportComment_(body, requestId);
    if (action === "decide_report") return handleDecideReport_(body, requestId);
    return jsonResponse_({
      ok: false,
      error: { code: "NOT_FOUND", message: "Rute Development tidak ditemukan." },
      requestId: requestId
    });
  } catch (error) {
    console.error("Development auth POST failed", {
      requestId: requestId,
      message: String(error && error.message ? error.message : error)
    });
    return jsonResponse_({
      ok: false,
      error: { code: "REQUEST_FAILED", message: "Permintaan akun tidak dapat diproses." },
      requestId: requestId
    });
  }
}

function handleRegister_(body, requestId) {
  var email = normalizeEmail_(body.email);
  var password = String(body.password || "");
  var penName = String(body.penName || "").trim();
  var origin = String(body.verificationOrigin || "").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return authError_("VALIDATION_ERROR", "Format email belum benar.", requestId);
  }
  if (password.length < 10 || password.length > 128) {
    return authError_("VALIDATION_ERROR", "Kata sandi harus terdiri dari 10–128 karakter.", requestId);
  }
  if (penName.length < 2 || penName.length > 60) {
    return authError_("VALIDATION_ERROR", "Nama pena harus terdiri dari 2–60 karakter.", requestId);
  }
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) {
    return authError_("INVALID_ORIGIN", "Alamat verifikasi tidak valid.", requestId);
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getDevelopmentSpreadsheet_();
    var users = ss.getSheetByName("USERS");
    var rows = users.getDataRange().getValues();
    var headers = rows[0].map(String);
    var ix = headerMap_(headers);
    for (var i = 1; i < rows.length; i++) {
      if (normalizeEmail_(rows[i][ix.email]) === email) {
        return authError_("EMAIL_UNAVAILABLE", "Email sudah terdaftar. Silakan masuk atau minta bantuan pemulihan akun.", requestId);
      }
    }

    var userId = Utilities.getUuid();
    var salt = Utilities.getUuid().replace(/-/g, "");
    var passwordHash = hashPassword_(password, salt);
    var now = new Date();
    users.appendRow([
      userId,
      email,
      email,
      salt + ":" + passwordHash,
      penName,
      "member",
      now,
      "pending_verification"
    ]);

    var token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
    var expiresAt = new Date(now.getTime() + RT2_AUTH.verificationMinutes * 60000);
    var settings = ss.getSheetByName("APP_SETTINGS");
    settings.appendRow([
      "email_verification:" + email,
      JSON.stringify({
        userId: userId,
        tokenHash: sha256Hex_(token),
        expiresAt: expiresAt.toISOString()
      }),
      now
    ]);
    var verificationRow = settings.getLastRow();
    var userRowNumber = users.getLastRow();

    try {
    MailApp.sendEmail({
      to: email,
      subject: "Verifikasi akun RuangTeduh",
      body: "Halo " + penName + ",\n\nUntuk mengaktifkan akun RuangTeduh, buka tautan berikut dalam 30 menit:\n\n" +
        origin + "/api/v1/auth/verify?token=" + encodeURIComponent(token) +
        "\n\nJika kamu tidak membuat akun ini, abaikan email ini.\n\nRuangTeduh"
    });
    } catch (mailError) {
      settings.deleteRow(verificationRow);
      users.deleteRow(userRowNumber);
      throw new Error("Email verifikasi tidak dapat dikirim. Periksa izin pengiriman email dan kuota Apps Script.");
    }

    return jsonResponse_({
      ok: true,
      data: {
        verificationRequired: true,
        email: email,
        message: "Akun dibuat. Periksa email untuk mengaktifkannya."
      },
      requestId: requestId
    });
  } finally {
    lock.releaseLock();
  }
}

function handleVerifyEmail_(params, requestId) {
  var token = String(params.token || "").trim();
  if (!token || token.length > 128) {
    return authError_("INVALID_VERIFICATION", "Tautan verifikasi tidak valid.", requestId);
  }

  var ss = getDevelopmentSpreadsheet_();
  var settings = ss.getSheetByName("APP_SETTINGS");
  var values = settings.getDataRange().getValues();
  var foundRow = -1;
  var record = null;

  for (var i = values.length - 1; i >= 1; i--) {
    var key = String(values[i][0] || "");
    if (key.indexOf("email_verification:") !== 0) continue;
    try {
      var candidate = JSON.parse(String(values[i][1] || "{}"));
      if (candidate.tokenHash === sha256Hex_(token)) {
        foundRow = i + 1;
        record = candidate;
        break;
      }
    } catch (ignore) {}
  }

  if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
    return authError_("VERIFICATION_EXPIRED", "Tautan verifikasi tidak berlaku atau sudah kedaluwarsa.", requestId);
  }

  var users = ss.getSheetByName("USERS");
  var userValues = users.getDataRange().getValues();
  var userHeaders = userValues[0].map(String);
  var ix = headerMap_(userHeaders);
  var activated = false;

  for (var j = 1; j < userValues.length; j++) {
    if (String(userValues[j][ix.id]) === String(record.userId)) {
      if (String(userValues[j][ix.status]) !== "pending_verification") {
        return authError_("ALREADY_VERIFIED", "Akun sudah diverifikasi. Silakan masuk.", requestId);
      }
      users.getRange(j + 1, ix.status + 1).setValue("active");
      activated = true;
      break;
    }
  }

  if (!activated) return authError_("ACCOUNT_NOT_FOUND", "Akun tidak ditemukan.", requestId);
  settings.deleteRow(foundRow);

  return jsonResponse_({
    ok: true,
    data: { verified: true, message: "Email berhasil diverifikasi. Silakan masuk." },
    requestId: requestId
  });
}

function handleLogin_(body, requestId) {
  var email = normalizeEmail_(body.email);
  var password = String(body.password || "");
  if (!email || !password || password.length > 128) {
    return authError_("INVALID_CREDENTIALS", "Email atau kata sandi tidak cocok.", requestId);
  }

  var ss = getDevelopmentSpreadsheet_();
  var users = ss.getSheetByName("USERS");
  var rows = users.getDataRange().getValues();
  var ix = headerMap_(rows[0].map(String));
  var userRow = null;
  var userRowNumber = 0;

  for (var i = 1; i < rows.length; i++) {
    if (normalizeEmail_(rows[i][ix.email]) === email) {
      userRow = rows[i];
      userRowNumber = i + 1;
      break;
    }
  }

  var attempt = checkLoginRateLimit_(ss, email);
  if (!attempt.allowed) {
    return authError_("RATE_LIMITED", "Terlalu banyak percobaan. Coba lagi nanti.", requestId);
  }

  if (!userRow) {
    recordLoginFailure_(ss, email);
    return authError_("INVALID_CREDENTIALS", "Email atau kata sandi tidak cocok.", requestId);
  }

  var stored = String(userRow[ix.password_hash] || "").split(":");
  if (stored.length !== 2 || !constantTimeEqual_(hashPassword_(password, stored[0]), stored[1])) {
    recordLoginFailure_(ss, email);
    return authError_("INVALID_CREDENTIALS", "Email atau kata sandi tidak cocok.", requestId);
  }

  if (String(userRow[ix.status]) !== "active") {
    return authError_("EMAIL_NOT_VERIFIED", "Verifikasi email terlebih dahulu sebelum masuk.", requestId);
  }

  clearLoginFailures_(ss, email);
  var token = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  var now = new Date();
  var expiresAt = new Date(now.getTime() + RT2_AUTH.sessionDays * 86400000);
  ss.getSheetByName("SESSIONS").appendRow([
    sha256Hex_(token),
    String(userRow[ix.id]),
    expiresAt.toISOString(),
    now
  ]);

  return jsonResponse_({
    ok: true,
    data: {
      sessionToken: token,
      expiresAt: expiresAt.toISOString(),
      account: {
        id: String(userRow[ix.id]),
        email: email,
        penName: getAuthorProfileData_(ss, String(userRow[ix.id]), userRow[ix.display_name]).penName,
        role: String(userRow[ix.role] || "member").toLowerCase(),
        bio: getAuthorProfileData_(ss, String(userRow[ix.id]), userRow[ix.display_name]).bio,
        avatarUrl: getAuthorProfileData_(ss, String(userRow[ix.id]), userRow[ix.display_name]).avatarUrl,
        coverUrl: getAuthorProfileData_(ss, String(userRow[ix.id]), userRow[ix.display_name]).coverUrl
      }
    },
    requestId: requestId
  });
}

function handleLogout_(body, requestId) {
  var token = String(body.sessionToken || "").trim();
  if (token) {
    var ss = getDevelopmentSpreadsheet_();
    var sessions = ss.getSheetByName("SESSIONS");
    var values = sessions.getDataRange().getValues();
    var tokenHash = sha256Hex_(token);
    for (var i = values.length - 1; i >= 1; i--) {
      if (constantTimeEqual_(String(values[i][0] || ""), tokenHash)) {
        sessions.deleteRow(i + 1);
      }
    }
  }
  return jsonResponse_({ ok: true, data: { loggedOut: true }, requestId: requestId });
}


/** Read the authenticated member's author profile from AUTHOR_PROFILES. */
function getAuthorCoverUrl_(ss, userId) {
  var sheet = ss.getSheetByName("AUTHOR_PROFILE_COVERS");
  if (!sheet || sheet.getLastRow() < 2) return null;
  var rows = sheet.getDataRange().getValues(); var ix = headerMap_(rows[0].map(String));
  for (var i = 1; i < rows.length; i++) if (String(rows[i][ix.user_id] || "") === String(userId)) return String(rows[i][ix.cover_url] || "") || null;
  return null;
}

function saveDevelopmentCover_(dataUrl, userId, ss) {
  var match = dataUrl.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error("Format sampul tidak valid.");
  var encoded = match[1]; if (encoded.length > 1100000) throw new Error("Sampul terlalu besar setelah diperkecil.");
  var bytes = Utilities.base64Decode(encoded); if (bytes.length > 850000) throw new Error("Ukuran sampul hasil kompresi melebihi batas.");
  var props = PropertiesService.getScriptProperties(); var folderId = props.getProperty("RT2_DEV_COVER_FOLDER_ID"); var folder = null;
  if (folderId) { try { folder = DriveApp.getFolderById(folderId); folder.getName(); } catch (e) { folder = null; } }
  if (!folder) { folder = DriveApp.createFolder("RUANGTEDUH 2.0 DEV - SAMPUL PENULIS"); props.setProperty("RT2_DEV_COVER_FOLDER_ID", folder.getId()); }
  var file = folder.createFile(Utilities.newBlob(bytes, "image/jpeg", "cover-" + userId + "-" + new Date().getTime() + ".jpg"));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = "https://drive.google.com/thumbnail?id=" + encodeURIComponent(file.getId()) + "&sz=w1600";
  var sheet = ss.getSheetByName("AUTHOR_PROFILE_COVERS");
  if (!sheet) { sheet = ss.insertSheet("AUTHOR_PROFILE_COVERS"); sheet.appendRow(["user_id", "cover_url", "updated_at"]); }
  var rows = sheet.getDataRange().getValues(); var ix = headerMap_(rows[0].map(String)); var rowNumber = 0;
  for (var i = 1; i < rows.length; i++) if (String(rows[i][ix.user_id] || "") === String(userId)) { rowNumber = i + 1; break; }
  if (rowNumber) { sheet.getRange(rowNumber, ix.cover_url + 1).setValue(url); sheet.getRange(rowNumber, ix.updated_at + 1).setValue(new Date()); }
  else sheet.appendRow([userId, url, new Date()]);
  return url;
}

function getAuthorProfileData_(ss, userId, fallbackName) {
  var sheet = ss.getSheetByName("AUTHOR_PROFILES");
  var values = sheet ? sheet.getDataRange().getValues() : [];
  if (values.length > 0) {
    var ix = headerMap_(values[0].map(String));
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][ix.user_id] || "") === String(userId)) {
        return {
          penName: String(values[i][ix.pen_name] || fallbackName || ""),
          bio: String(values[i][ix.bio] || ""),
          avatarUrl: String(values[i][ix.avatar_url] || "") || null,
          coverUrl: getAuthorCoverUrl_(ss, userId)
        };
      }
    }
  }
  return { penName: String(fallbackName || ""), bio: "", avatarUrl: null, coverUrl: getAuthorCoverUrl_(ss, userId) };
}

function handleMyProfile_(params, requestId) {
  var context = getAuthenticatedUserContext_(params.sessionToken);
  if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
  var profile = getAuthorProfileData_(context.spreadsheet, context.userId, context.penName);
  return jsonResponse_({ ok: true, data: {
    id: context.userId, email: context.email, penName: profile.penName,
    bio: profile.bio, avatarUrl: profile.avatarUrl, coverUrl: profile.coverUrl, role: context.role
  }, requestId: requestId });
}

function handleSaveMyProfile_(body, requestId) {
  var context = getAuthenticatedUserContext_(body.sessionToken);
  if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
  var penName = String(body.penName || "").trim();
  var bio = String(body.bio || "").trim();
  var avatarData = String(body.avatarData || "").trim();
  var coverData = String(body.coverData || "").trim();
  if (penName.length < 2 || penName.length > 40) return authError_("VALIDATION_ERROR", "Nama pena harus terdiri dari 2–40 karakter.", requestId);
  if (bio.length > 240) return authError_("VALIDATION_ERROR", "Bio maksimal 240 karakter.", requestId);
  if (avatarData && avatarData.length > 1100000) return authError_("VALIDATION_ERROR", "Ukuran foto terlalu besar. Maksimal 2 MB sebelum kompresi.", requestId);
  if (coverData && coverData.length > 1100000) return authError_("VALIDATION_ERROR", "Ukuran sampul terlalu besar setelah kompresi.", requestId);
  var ss = context.spreadsheet;
  var uploadedAvatarUrl = "";
  var uploadedCoverUrl = "";
  if (coverData) { try { uploadedCoverUrl = saveDevelopmentCover_(coverData, context.userId, ss); } catch (coverError) { return authError_("COVER_UPLOAD_FAILED", String(coverError && coverError.message ? coverError.message : "Sampul gagal diunggah."), requestId); } }
  if (avatarData) {
    try {
      uploadedAvatarUrl = saveDevelopmentAvatar_(avatarData, context.userId);
    } catch (avatarError) {
      return authError_("AVATAR_UPLOAD_FAILED", String(avatarError && avatarError.message ? avatarError.message : "Foto profil gagal diunggah."), requestId);
    }
  }
  var sheet = ss.getSheetByName("AUTHOR_PROFILES");
  if (!sheet) return authError_("PROFILE_STORAGE_UNAVAILABLE", "Tab profil penulis belum tersedia di Spreadsheet Development.", requestId);
  var values = sheet.getDataRange().getValues();
  var ix = headerMap_(values[0].map(String));
  var rowNumber = 0;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][ix.user_id] || "") === context.userId) { rowNumber = i + 1; break; }
  }
  var now = new Date();
  if (rowNumber) {
    sheet.getRange(rowNumber, ix.pen_name + 1).setValue(penName);
    sheet.getRange(rowNumber, ix.bio + 1).setValue(bio);
    if (uploadedAvatarUrl) sheet.getRange(rowNumber, ix.avatar_url + 1).setValue(uploadedAvatarUrl);
    // Saving the public-facing author profile opts it into the public author directory.
    // Only public profile fields are exposed; account email and user_id remain private.
    sheet.getRange(rowNumber, ix.visibility + 1).setValue("public");
    sheet.getRange(rowNumber, ix.updated_at + 1).setValue(now);
  } else {
    var row = new Array(values[0].length).fill("");
    row[ix.id] = Utilities.getUuid(); row[ix.user_id] = context.userId;
    row[ix.pen_name] = penName; row[ix.avatar_url] = uploadedAvatarUrl; row[ix.bio] = bio;
    row[ix.visibility] = "public"; row[ix.created_at] = now; row[ix.updated_at] = now;
    sheet.appendRow(row);
  }
  var users = ss.getSheetByName("USERS");
  var userValues = users.getDataRange().getValues();
  var userIx = headerMap_(userValues[0].map(String));
  for (var j = 1; j < userValues.length; j++) {
    if (String(userValues[j][userIx.id]) === context.userId) {
      users.getRange(j + 1, userIx.display_name + 1).setValue(penName);
      break;
    }
  }
  var saved = getAuthorProfileData_(ss, context.userId, penName);
  return jsonResponse_({ ok: true, data: {
    id: context.userId, email: context.email, penName: saved.penName,
    bio: saved.bio, avatarUrl: saved.avatarUrl, coverUrl: saved.coverUrl, role: context.role
  }, requestId: requestId });
}

/** Save a compressed profile image to a dedicated Development-only Drive folder. */
function saveDevelopmentAvatar_(dataUrl, userId) {
  var match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error("Format foto tidak valid.");
  var mimeType = match[1];
  var encoded = match[2];
  if (encoded.length > 1100000) throw new Error("Foto terlalu besar setelah diperkecil.");
  var bytes = Utilities.base64Decode(encoded);
  if (bytes.length > 850000) throw new Error("Ukuran foto hasil kompresi melebihi batas.");
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty("RT2_DEV_AVATAR_FOLDER_ID");
  var folder;
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); folder.getName(); } catch (e) { folder = null; }
  }
  if (!folder) {
    folder = DriveApp.createFolder("RUANGTEDUH 2.0 DEV - FOTO PROFIL");
    props.setProperty("RT2_DEV_AVATAR_FOLDER_ID", folder.getId());
  }
  var extension = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  var blob = Utilities.newBlob(bytes, mimeType, "avatar-" + userId + "-" + new Date().getTime() + "." + extension);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(file.getId()) + "&sz=w640";
}


/** Run once manually in the Development Apps Script editor to authorize Drive access. */
function authorizeDevelopmentAvatarDrive_() {
  var ss = getDevelopmentSpreadsheet_();
  if (ss.getName() !== "DATABASE RUANGTEDUH DEV") {
    throw new Error("Dibatalkan: skrip ini bukan lingkungan DATABASE RUANGTEDUH DEV.");
  }
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty("RT2_DEV_AVATAR_FOLDER_ID");
  var folder = null;
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); folder.getName(); } catch (e) { folder = null; }
  }
  if (!folder) {
    folder = DriveApp.createFolder("RUANGTEDUH 2.0 DEV - FOTO PROFIL");
    props.setProperty("RT2_DEV_AVATAR_FOLDER_ID", folder.getId());
  }
  Logger.log("Folder foto profil Development siap: " + folder.getName());
  return { ok: true, environment: "development", folderName: folder.getName() };
}

function handleAccountMe_(params, requestId) {
  var token = String(params.sessionToken || "").trim();
  if (!token) return authError_("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", requestId);

  var ss = getDevelopmentSpreadsheet_();
  var sessions = ss.getSheetByName("SESSIONS").getDataRange().getValues();
  var tokenHash = sha256Hex_(token);
  var userId = "";
  for (var i = 1; i < sessions.length; i++) {
    if (constantTimeEqual_(String(sessions[i][0] || ""), tokenHash) &&
        new Date(sessions[i][2]).getTime() > Date.now()) {
      userId = String(sessions[i][1] || "");
      break;
    }
  }
  if (!userId) return authError_("UNAUTHENTICATED", "Sesi tidak berlaku. Silakan masuk kembali.", requestId);

  var users = ss.getSheetByName("USERS").getDataRange().getValues();
  var ix = headerMap_(users[0].map(String));
  for (var j = 1; j < users.length; j++) {
    if (String(users[j][ix.id]) === userId && String(users[j][ix.status]) === "active") {
      return jsonResponse_({
        ok: true,
        data: {
          id: userId,
          email: String(users[j][ix.email]),
          penName: getAuthorProfileData_(ss, userId, users[j][ix.display_name]).penName,
          role: String(users[j][ix.role] || "member").toLowerCase(),
          bio: getAuthorProfileData_(ss, userId, users[j][ix.display_name]).bio,
          avatarUrl: getAuthorProfileData_(ss, userId, users[j][ix.display_name]).avatarUrl,
          coverUrl: getAuthorProfileData_(ss, userId, users[j][ix.display_name]).coverUrl
        },
        requestId: requestId
      });
    }
  }
  return authError_("UNAUTHENTICATED", "Sesi tidak berlaku. Silakan masuk kembali.", requestId);
}



/** Return only public author profile IDs followed by the authenticated account. */
function handleMyFollows_(params, requestId) {
  var context = getAuthenticatedUserContext_(params.sessionToken);
  if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
  try {
    var ss = context.spreadsheet;
    var follows = ss.getSheetByName("FOLLOWS");
    var profiles = ss.getSheetByName("AUTHOR_PROFILES");
    if (!follows || !profiles) return authError_("FOLLOW_STORAGE_UNAVAILABLE", "Penyimpanan daftar penulis belum tersedia.", requestId);
    var profileRows = profiles.getDataRange().getValues();
    var profileIx = headerMap_(profileRows[0].map(String));
    var profileIdByUser = {};
    for (var p = 1; p < profileRows.length; p++) {
      if (String(profileRows[p][profileIx.visibility] || "").toLowerCase() === "public") {
        profileIdByUser[String(profileRows[p][profileIx.user_id] || "")] = String(profileRows[p][profileIx.id] || "");
      }
    }
    var rows = follows.getDataRange().getValues();
    var ix = headerMap_(rows[0].map(String));
    var authorIds = [];
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][ix.follower_user_id] || "") !== context.userId) continue;
      var publicId = profileIdByUser[String(rows[i][ix.followed_user_id] || "")];
      if (publicId && authorIds.indexOf(publicId) === -1) authorIds.push(publicId);
    }
    return jsonResponse_({ ok: true, data: { authorIds: authorIds }, requestId: requestId });
  } catch (error) {
    console.error("My follows read failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("FOLLOWS_READ_FAILED", "Daftar penulis yang diikuti belum dapat dimuat.", requestId);
  }
}

/** Idempotently follow or unfollow a public author, scoped to the signed-in account. */
function handleSetAuthorFollow_(body, requestId) {
  var context = getAuthenticatedUserContext_(body.sessionToken);
  if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
  var authorId = String(body.authorId || "").trim();
  var following = body.following === true;
  if (!authorId || authorId.length > 128) return authError_("VALIDATION_ERROR", "ID penulis tidak valid.", requestId);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = context.spreadsheet;
    var profiles = ss.getSheetByName("AUTHOR_PROFILES");
    var follows = ss.getSheetByName("FOLLOWS");
    if (!profiles || !follows) return authError_("FOLLOW_STORAGE_UNAVAILABLE", "Penyimpanan daftar penulis belum tersedia.", requestId);
    var profileRows = profiles.getDataRange().getValues();
    var profileIx = headerMap_(profileRows[0].map(String));
    var targetUserId = "";
    for (var i = 1; i < profileRows.length; i++) {
      if (String(profileRows[i][profileIx.id] || "") === authorId &&
          String(profileRows[i][profileIx.visibility] || "").toLowerCase() === "public") {
        targetUserId = String(profileRows[i][profileIx.user_id] || "");
        break;
      }
    }
    if (!targetUserId) return authError_("NOT_FOUND", "Profil penulis publik tidak ditemukan.", requestId);
    if (targetUserId === context.userId) return authError_("CANNOT_FOLLOW_SELF", "Kamu tidak perlu mengikuti profil sendiri.", requestId);
    var values = follows.getDataRange().getValues();
    var ix = headerMap_(values[0].map(String));
    var matchingRows = [];
    for (var j = 1; j < values.length; j++) {
      if (String(values[j][ix.follower_user_id] || "") === context.userId &&
          String(values[j][ix.followed_user_id] || "") === targetUserId) matchingRows.push(j + 1);
    }
    if (following && matchingRows.length === 0) {
      follows.appendRow([Utilities.getUuid(), context.userId, targetUserId, new Date()]);
    } else if (!following && matchingRows.length) {
      for (var k = matchingRows.length - 1; k >= 0; k--) follows.deleteRow(matchingRows[k]);
    }
    return jsonResponse_({ ok: true, data: { authorId: authorId, following: following }, requestId: requestId });
  } catch (error) {
    console.error("Set author follow failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("FOLLOW_UPDATE_FAILED", "Status mengikuti penulis belum dapat disimpan.", requestId);
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================
   WRITER STUDIO — PRIVATE DEVELOPMENT DRAFTS
   Drafts are stored in POSTS and are always private until a
   separate moderation/publication workflow explicitly approves.
   ============================================================ */

function getAuthenticatedUserContext_(token) {
  token = String(token || "").trim();
  if (!token) return null;
  var ss = getDevelopmentSpreadsheet_();
  var sessionSheet = ss.getSheetByName("SESSIONS");
  var sessionRows = sessionSheet.getDataRange().getValues();
  var tokenHash = sha256Hex_(token);
  var userId = "";
  for (var i = 1; i < sessionRows.length; i++) {
    if (constantTimeEqual_(String(sessionRows[i][0] || ""), tokenHash) &&
        new Date(sessionRows[i][2]).getTime() > Date.now()) {
      userId = String(sessionRows[i][1] || "");
      break;
    }
  }
  if (!userId) return null;
  var userRows = ss.getSheetByName("USERS").getDataRange().getValues();
  var userIndex = headerMap_(userRows[0].map(String));
  for (var j = 1; j < userRows.length; j++) {
    if (String(userRows[j][userIndex.id]) === userId &&
        String(userRows[j][userIndex.status]) === "active") {
      return {
        spreadsheet: ss,
        userId: userId,
        email: String(userRows[j][userIndex.email] || ""),
        penName: String(userRows[j][userIndex.display_name] || ""),
        role: String(userRows[j][userIndex.role] || "member").toLowerCase()
      };
    }
  }
  return null;
}


/** Read notifications belonging only to the authenticated Development account. */
function handleMyNotifications_(params, requestId) {
  try {
    var context = getAuthenticatedUserContext_(params.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
    var sheet = context.spreadsheet.getSheetByName("NOTIFICATIONS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    var items = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (String(row[index.user_id] || "") !== context.userId) continue;
      var payload = {};
      try { payload = JSON.parse(String(row[index.payload_json] || "{}")); } catch (_) {}
      var created = row[index.created_at];
      items.push({
        id: String(row[index.id] || ""),
        type: String(row[index.type] || "publication"),
        title: String(payload.title || "Pembaruan karya"),
        message: String(payload.message || payload.note || "Ada pembaruan pada karya kamu."),
        createdAt: created instanceof Date ? created.toISOString() : String(created || ""),
        readAt: row[index.read_at] ? (row[index.read_at] instanceof Date ? row[index.read_at].toISOString() : String(row[index.read_at])) : null
      });
    }
    items.sort(function(a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    return jsonResponse_({ ok: true, data: { items: items.slice(0, 60), pagination: { page: 1, pageSize: 60, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / 60)) } }, requestId: requestId });
  } catch (error) {
    console.error("Notifications read failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("NOTIFICATIONS_READ_FAILED", "Notifikasi belum dapat dimuat.", requestId);
  }
}

/** Mark one notification or all notifications read, scoped to the signed-in account. */
function handleMarkNotificationRead_(body, requestId) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var context = getAuthenticatedUserContext_(body.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
    var id = String(body.id || "").trim();
    if (!id || id.length > 128) return authError_("VALIDATION_ERROR", "ID notifikasi tidak valid.", requestId);
    var sheet = context.spreadsheet.getSheetByName("NOTIFICATIONS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    var now = new Date();
    var updated = 0;
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][index.user_id] || "") !== context.userId) continue;
      if (id !== "*" && String(values[i][index.id] || "") !== id) continue;
      if (!values[i][index.read_at]) {
        sheet.getRange(i + 1, index.read_at + 1).setValue(now);
        updated++;
      }
      if (id !== "*") break;
    }
    if (id !== "*" && updated === 0) return authError_("NOT_FOUND", "Notifikasi tidak ditemukan atau sudah dibaca.", requestId);
    return jsonResponse_({ ok: true, data: { readAt: now.toISOString(), updated: updated }, requestId: requestId });
  } catch (error) {
    console.error("Notification read update failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("NOTIFICATION_UPDATE_FAILED", "Status notifikasi belum dapat diperbarui.", requestId);
  } finally {
    lock.releaseLock();
  }
}

/** Return publication status for every work owned by the authenticated account. */
function handleMyWorkStatus_(params, requestId) {
  try {
    var context = getAuthenticatedUserContext_(params.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
    var posts = context.spreadsheet.getSheetByName("POSTS").getDataRange().getValues();
    var postIndex = headerMap_(posts[0].map(String));
    var moderation = context.spreadsheet.getSheetByName("POST_MODERATION").getDataRange().getValues();
    var modIndex = headerMap_(moderation[0].map(String));
    var latestNotes = {};
    for (var m = 1; m < moderation.length; m++) {
      var postId = String(moderation[m][modIndex.post_id] || "");
      if (!postId) continue;
      var stamp = moderation[m][modIndex.created_at] instanceof Date ? moderation[m][modIndex.created_at].getTime() : new Date(moderation[m][modIndex.created_at]).getTime();
      if (!latestNotes[postId] || stamp >= latestNotes[postId].stamp) {
        latestNotes[postId] = { stamp: stamp, note: String(moderation[m][modIndex.note] || "") };
      }
    }
    var items = [];
    for (var i = 1; i < posts.length; i++) {
      var row = posts[i];
      if (String(row[postIndex.user_id] || "") !== context.userId) continue;
      var updated = row[postIndex.updated_at];
      var id = String(row[postIndex.id] || "");
      items.push({
        id: id,
        title: String(row[postIndex.title] || "Tanpa judul"),
        status: String(row[postIndex.status] || "draft").toLowerCase(),
        updatedAt: updated instanceof Date ? updated.toISOString() : String(updated || ""),
        reviewNote: latestNotes[id] ? latestNotes[id].note : ""
      });
    }
    items.sort(function(a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
    return jsonResponse_({ ok: true, data: { items: items }, requestId: requestId });
  } catch (error) {
    console.error("My work status read failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("WORK_STATUS_READ_FAILED", "Status karya belum dapat dimuat.", requestId);
  }
}

function handleMyDrafts_(params, requestId) {
  try {
    var context = getAuthenticatedUserContext_(params.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali untuk melihat draf.", requestId);
    var sheet = context.spreadsheet.getSheetByName("POSTS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    var drafts = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (String(row[index.user_id] || "") !== context.userId) continue;
      var status = String(row[index.status] || "").toLowerCase();
      if (status !== "draft") continue;
      drafts.push({
        id: String(row[index.id] || ""),
        title: String(row[index.title] || ""),
        category: String(row[index.type] || "Cerita"),
        mood: String(row[index.mood] || "Golden Afternoon"),
        content: String(row[index.content] || ""),
        updatedAt: row[index.updated_at] instanceof Date
          ? row[index.updated_at].toISOString()
          : String(row[index.updated_at] || "")
      });
    }
    drafts.sort(function(a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
    return jsonResponse_({ ok: true, data: { items: drafts }, requestId: requestId });
  } catch (error) {
    console.error("My drafts read failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("DRAFTS_READ_FAILED", "Draf belum dapat dimuat. Coba lagi.", requestId);
  }
}

function handleSaveDraft_(body, requestId) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var context = getAuthenticatedUserContext_(body.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali sebelum menyimpan draf.", requestId);
    var title = String(body.title || "").trim();
    var category = String(body.category || "Cerita").trim();
    var mood = String(body.mood || "Golden Afternoon").trim();
    var content = String(body.content || "");
    var id = String(body.id || "").trim();
    if (title.length > 120 || category.length < 1 || category.length > 40 ||
        mood.length < 1 || mood.length > 60 || content.length > 50000 ||
        (id && id.length > 128)) {
      return authError_("VALIDATION_ERROR", "Judul, kategori, suasana, atau isi draf melewati batas yang diizinkan.", requestId);
    }
    var sheet = context.spreadsheet.getSheetByName("POSTS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    var now = new Date();
    var rowNumber = -1;
    var createdAt = now;
    if (id) {
      for (var i = 1; i < values.length; i++) {
        if (String(values[i][index.id] || "") === id) {
          if (String(values[i][index.user_id] || "") !== context.userId) {
            return authError_("NOT_FOUND", "Draf tidak ditemukan.", requestId);
          }
          if (String(values[i][index.status] || "").toLowerCase() !== "draft") {
            return authError_("DRAFT_LOCKED", "Draf ini sudah masuk proses peninjauan dan tidak dapat diubah dari editor.", requestId);
          }
          rowNumber = i + 1;
          createdAt = values[i][index.created_at] || now;
          break;
        }
      }
      if (rowNumber < 0) return authError_("NOT_FOUND", "Draf tidak ditemukan.", requestId);
    } else {
      id = Utilities.getUuid();
    }

    var row = new Array(values[0].length).fill("");
    row[index.id] = id;
    row[index.user_id] = context.userId;
    row[index.type] = category;
    row[index.title] = title;
    row[index.content] = content;
    row[index.mood] = mood;
    row[index.visibility] = "private";
    row[index.status] = "draft";
    row[index.author_name] = context.penName;
    row[index.created_at] = createdAt;
    row[index.updated_at] = now;
    if (rowNumber > 0) {
      sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }
    return jsonResponse_({
      ok: true,
      data: {
        draft: { id: id, title: title, category: category, mood: mood, content: content, updatedAt: now.toISOString() }
      },
      requestId: requestId
    });
  } catch (error) {
    console.error("Draft save failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("DRAFT_SAVE_FAILED", "Draf belum berhasil disimpan. Coba lagi.", requestId);
  } finally {
    lock.releaseLock();
  }
}

function handleSubmitDraft_(body, requestId) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var context = getAuthenticatedUserContext_(body.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali sebelum mengajukan tulisan.", requestId);
    var id = String(body.id || "").trim();
    if (!id || id.length > 128) return authError_("VALIDATION_ERROR", "ID draf tidak valid.", requestId);
    var sheet = context.spreadsheet.getSheetByName("POSTS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][index.id] || "") !== id) continue;
      if (String(values[i][index.user_id] || "") !== context.userId) return authError_("NOT_FOUND", "Draf tidak ditemukan.", requestId);
      if (String(values[i][index.status] || "").toLowerCase() !== "draft") return authError_("DRAFT_LOCKED", "Tulisan ini sudah diajukan atau sedang ditinjau.", requestId);
      var title = String(values[i][index.title] || "").trim();
      var content = String(values[i][index.content] || "").trim();
      if (title.length < 3 || content.length < 30) return authError_("VALIDATION_ERROR", "Judul minimal 3 karakter dan isi minimal 30 karakter.", requestId);
      var now = new Date();
      sheet.getRange(i + 1, index.visibility + 1).setValue("private");
      sheet.getRange(i + 1, index.status + 1).setValue("pending_review");
      sheet.getRange(i + 1, index.updated_at + 1).setValue(now);
      var moderation = context.spreadsheet.getSheetByName("POST_MODERATION");
      moderation.appendRow([Utilities.getUuid(), id, "", "system", "submitted", "", now]);
      context.spreadsheet.getSheetByName("NOTIFICATIONS").appendRow([Utilities.getUuid(), context.userId, "publication", JSON.stringify({ title: "Karya masuk antrean tinjauan", message: "“" + title + "” berhasil dikirim dan sedang menunggu pemeriksaan Owner.", postId: id }), "", now]);
      return jsonResponse_({ ok: true, data: { id: id, status: "pending_review", submittedAt: now.toISOString() }, requestId: requestId });
    }
    return authError_("NOT_FOUND", "Draf tidak ditemukan.", requestId);
  } catch (error) {
    console.error("Draft submission failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("SUBMISSION_FAILED", "Tulisan belum berhasil diajukan. Coba lagi.", requestId);
  } finally {
    lock.releaseLock();
  }
}


/** Owner-only queue of works awaiting publication review. */
function handleOwnerModerationQueue_(params, requestId) {
  try {
    var context = getAuthenticatedUserContext_(params.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
    if (context.role !== "owner") return authError_("FORBIDDEN", "Hanya Owner yang dapat membuka antrean moderasi.", requestId);
    var sheet = context.spreadsheet.getSheetByName("POSTS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    var items = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (String(row[index.status] || "").toLowerCase() !== "pending_review") continue;
      items.push({
        id: String(row[index.id] || ""),
        title: String(row[index.title] || ""),
        category: String(row[index.type] || "Cerita"),
        mood: String(row[index.mood] || ""),
        content: String(row[index.content] || ""),
        authorName: String(row[index.author_name] || "Penulis"),
        submittedAt: row[index.updated_at] instanceof Date ? row[index.updated_at].toISOString() : String(row[index.updated_at] || "")
      });
    }
    items.sort(function(a, b) { return String(a.submittedAt).localeCompare(String(b.submittedAt)); });
    return jsonResponse_({ ok: true, data: { items: items, total: items.length }, requestId: requestId });
  } catch (error) {
    console.error("Owner moderation queue read failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("MODERATION_QUEUE_FAILED", "Antrean moderasi belum dapat dimuat.", requestId);
  }
}

/** Notify each follower once when an author publishes a newly approved work. */
function notifyAuthorFollowersOfPublication_(spreadsheet, authorUserId, postId, postTitle, now) {
  var follows = spreadsheet.getSheetByName("FOLLOWS");
  var notifications = spreadsheet.getSheetByName("NOTIFICATIONS");
  if (!follows || !notifications || follows.getLastRow() < 2) return 0;

  var followValues = follows.getDataRange().getValues();
  var followIndex = headerMap_(followValues[0].map(String));
  var followerIds = {};
  for (var i = 1; i < followValues.length; i++) {
    if (String(followValues[i][followIndex.followed_user_id] || "") !== authorUserId) continue;
    var followerId = String(followValues[i][followIndex.follower_user_id] || "");
    if (followerId && followerId !== authorUserId) followerIds[followerId] = true;
  }
  var recipients = Object.keys(followerIds);
  if (!recipients.length) return 0;

  var authorName = "Penulis yang kamu ikuti";
  var profiles = spreadsheet.getSheetByName("AUTHOR_PROFILES");
  if (profiles && profiles.getLastRow() > 1) {
    var profileValues = profiles.getDataRange().getValues();
    var profileIndex = headerMap_(profileValues[0].map(String));
    for (var p = 1; p < profileValues.length; p++) {
      if (String(profileValues[p][profileIndex.user_id] || "") === authorUserId &&
          String(profileValues[p][profileIndex.visibility] || "").toLowerCase() === "public") {
        authorName = String(profileValues[p][profileIndex.pen_name] || authorName);
        break;
      }
    }
  }

  var notificationValues = notifications.getDataRange().getValues();
  var notificationIndex = headerMap_(notificationValues[0].map(String));
  var alreadySent = {};
  for (var n = 1; n < notificationValues.length; n++) {
    if (String(notificationValues[n][notificationIndex.type] || "") !== "publication") continue;
    var existingUser = String(notificationValues[n][notificationIndex.user_id] || "");
    if (!followerIds[existingUser]) continue;
    var existingPayload = {};
    try { existingPayload = JSON.parse(String(notificationValues[n][notificationIndex.payload_json] || "{}")); } catch (_) {}
    if (String(existingPayload.event || "") === "followed_author_publication" &&
        String(existingPayload.postId || "") === postId) alreadySent[existingUser] = true;
  }

  var rows = [];
  recipients.forEach(function(followerId) {
    if (alreadySent[followerId]) return;
    rows.push([
      Utilities.getUuid(),
      followerId,
      "publication",
      JSON.stringify({
        event: "followed_author_publication",
        postId: postId,
        title: "Penulis yang kamu ikuti menerbitkan karya baru",
        message: authorName + ' menerbitkan karya baru: “' + postTitle + '”. Yuk, baca di RuangTeduh.',
        authorName: authorName
      }),
      "",
      now
    ]);
  });
  if (rows.length) {
    notifications.getRange(notifications.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  return rows.length;
}

/** Owner-only decision; every decision is written to POSTS and POST_MODERATION. */
function handleOwnerModerationDecision_(body, requestId) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var context = getAuthenticatedUserContext_(body.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali.", requestId);
    if (context.role !== "owner") return authError_("FORBIDDEN", "Hanya Owner yang dapat memutuskan moderasi.", requestId);
    var id = String(body.id || "").trim();
    var decision = String(body.decision || "").trim().toLowerCase();
    var note = String(body.note || "").trim();
    if (!id || id.length > 128 || ["approve", "request_changes", "reject"].indexOf(decision) === -1 || note.length > 1000) {
      return authError_("VALIDATION_ERROR", "Data keputusan moderasi tidak valid.", requestId);
    }
    var posts = context.spreadsheet.getSheetByName("POSTS");
    var values = posts.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    var rowNumber = -1;
    var authorId = "";
    var title = "";
    for (var i = 1; i < values.length; i++) {
      if (String(values[i][index.id] || "") !== id) continue;
      if (String(values[i][index.status] || "").toLowerCase() !== "pending_review") {
        return authError_("ALREADY_REVIEWED", "Karya ini sudah diproses atau tidak lagi menunggu tinjauan.", requestId);
      }
      rowNumber = i + 1;
      authorId = String(values[i][index.user_id] || "");
      title = String(values[i][index.title] || "");
      break;
    }
    if (rowNumber < 0) return authError_("NOT_FOUND", "Karya tidak ditemukan dalam antrean.", requestId);

    var now = new Date();
    var nextStatus = decision === "approve" ? "published" : (decision === "request_changes" ? "revision_requested" : "rejected");
    var nextVisibility = decision === "approve" ? "public" : "private";
    posts.getRange(rowNumber, index.status + 1).setValue(nextStatus);
    posts.getRange(rowNumber, index.visibility + 1).setValue(nextVisibility);
    posts.getRange(rowNumber, index.updated_at + 1).setValue(now);

    context.spreadsheet.getSheetByName("POST_MODERATION").appendRow([
      Utilities.getUuid(), id, "", context.userId, decision, note, now
    ]);
    context.spreadsheet.getSheetByName("AUDIT_LOGS").appendRow([
      Utilities.getUuid(), context.userId, "post_moderation_" + decision, "post", id,
      JSON.stringify({ title: title, status: nextStatus }), now
    ]);
    if (authorId) {
      var message = decision === "approve" ? "Karyamu telah disetujui dan diterbitkan." :
        (decision === "request_changes" ? "Karyamu memerlukan revisi sebelum dapat diterbitkan." : "Karyamu belum dapat diterbitkan.");
      context.spreadsheet.getSheetByName("NOTIFICATIONS").appendRow([
        Utilities.getUuid(), authorId, decision === "approve" ? "publication_approved" : "publication_update",
        JSON.stringify({ postId: id, title: title, message: message, note: note }), "", now
      ]);
    }
    if (decision === "approve" && authorId) {
      notifyAuthorFollowersOfPublication_(context.spreadsheet, authorId, id, title, now);
    }
    return jsonResponse_({ ok: true, data: { id: id, decision: decision, status: nextStatus, visibility: nextVisibility, decidedAt: now.toISOString() }, requestId: requestId });
  } catch (error) {
    console.error("Owner moderation decision failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("MODERATION_DECISION_FAILED", "Keputusan moderasi belum berhasil disimpan.", requestId);
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteDraft_(body, requestId) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var context = getAuthenticatedUserContext_(body.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED", "Silakan masuk kembali sebelum menghapus draf.", requestId);
    var id = String(body.id || "").trim();
    if (!id || id.length > 128) return authError_("VALIDATION_ERROR", "ID draf tidak valid.", requestId);
    var sheet = context.spreadsheet.getSheetByName("POSTS");
    var values = sheet.getDataRange().getValues();
    var index = headerMap_(values[0].map(String));
    for (var i = values.length - 1; i >= 1; i--) {
      if (String(values[i][index.id] || "") !== id) continue;
      if (String(values[i][index.user_id] || "") !== context.userId ||
          String(values[i][index.status] || "").toLowerCase() !== "draft") {
        return authError_("NOT_FOUND", "Draf tidak ditemukan atau sudah dikunci.", requestId);
      }
      sheet.deleteRow(i + 1);
      return jsonResponse_({ ok: true, data: { deleted: true, id: id }, requestId: requestId });
    }
    return authError_("NOT_FOUND", "Draf tidak ditemukan.", requestId);
  } catch (error) {
    console.error("Draft delete failed", { requestId: requestId, message: String(error && error.message ? error.message : error) });
    return authError_("DRAFT_DELETE_FAILED", "Draf belum berhasil dihapus. Coba lagi.", requestId);
  } finally {
    lock.releaseLock();
  }
}


/* ============================================================
   COMMUNITY — SPREADSHEET-BACKED COMMENTS, RATINGS & REPORTS
   All identity and ownership checks are performed server-side.
   ============================================================ */

function findPublishedPost_(ss, postId) {
  var sheet = ss.getSheetByName("POSTS");
  if (!sheet || sheet.getLastRow() < 2) return null;
  var values = sheet.getDataRange().getValues();
  var ix = headerMap_(values[0].map(String));
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][ix.id] || "") === postId &&
        String(values[i][ix.status] || "").toLowerCase() === "published" &&
        String(values[i][ix.visibility] || "").toLowerCase() === "public") {
      return { row: values[i], index: ix };
    }
  }
  return null;
}

function handlePublicCommunity_(params, requestId) {
  try {
    var ss = getDevelopmentSpreadsheet_();
    var postId = String(params.postId || "").trim();
    if (!postId || postId.length > 128) return authError_("VALIDATION_ERROR", "ID karya tidak valid.", requestId);
    if (!findPublishedPost_(ss, postId)) return authError_("NOT_FOUND", "Karya publik tidak ditemukan.", requestId);
    var commentsSheet = ss.getSheetByName("COMMENTS");
    var values = commentsSheet.getDataRange().getValues();
    var ix = headerMap_(values[0].map(String));
    var users = ss.getSheetByName("USERS").getDataRange().getValues();
    var ux = headerMap_(users[0].map(String));
    var names = {};
    for (var u = 1; u < users.length; u++) names[String(users[u][ux.id] || "")] = String(users[u][ux.display_name] || "Pembaca");
    var viewer = getAuthenticatedUserContext_(params.sessionToken);
    var comments = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (String(row[ix.post_id] || "") !== postId || String(row[ix.status] || "visible").toLowerCase() !== "visible") continue;
      var created = row[ix.created_at];
      comments.push({
        id: String(row[ix.id] || ""), workId: postId,
        parentId: String(row[ix.parent_id] || "") || null,
        authorId: "",
        isMine: !!(viewer && String(row[ix.user_id] || "") === viewer.userId),
        authorName: names[String(row[ix.user_id] || "")] || "Pembaca",
        content: String(row[ix.content] || ""),
        createdAt: created instanceof Date ? created.toISOString() : String(created || "")
      });
    }
    comments.sort(function(a,b) { return String(a.createdAt).localeCompare(String(b.createdAt)); });
    var ratingsSheet = ss.getSheetByName("POST_RATINGS");
    var ratingValues = ratingsSheet.getDataRange().getValues();
    var rx = headerMap_(ratingValues[0].map(String));
    var sum = 0, count = 0, myRating = null;
    for (var r = 1; r < ratingValues.length; r++) {
      if (String(ratingValues[r][rx.post_id] || "") !== postId) continue;
      var stars = Number(ratingValues[r][rx.stars]);
      if (stars >= 1 && stars <= 5) { sum += stars; count++; }
      if (viewer && String(ratingValues[r][rx.user_id] || "") === viewer.userId) myRating = stars;
    }
    return jsonResponse_({ ok:true, data:{ comments:comments, rating:{ average:count ? Math.round((sum/count)*10)/10 : 0, count:count, myRating:myRating } }, requestId:requestId });
  } catch (error) {
    console.error("Public community read failed", {requestId:requestId,message:String(error && error.message ? error.message : error)});
    return authError_("COMMUNITY_READ_FAILED","Percakapan dan rating belum dapat dimuat.",requestId);
  }
}

function handleAddComment_(body, requestId) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var context = getAuthenticatedUserContext_(body.sessionToken);
    if (!context) return authError_("UNAUTHENTICATED","Silakan masuk untuk berkomentar.",requestId);
    var postId = String(body.workId || "").trim();
    var parentId = String(body.parentId || "").trim();
    var content = String(body.content || "").trim();
    if (!postId || postId.length > 128 || content.length < 2 || content.length > 600) return authError_("VALIDATION_ERROR","Komentar harus 2–600 karakter.",requestId);
    if (!findPublishedPost_(context.spreadsheet, postId)) return authError_("NOT_FOUND","Karya publik tidak ditemukan.",requestId);
    var sheet = context.spreadsheet.getSheetByName("COMMENTS");
    if (parentId) {
      var rows = sheet.getDataRange().getValues(), ix = headerMap_(rows[0].map(String)), parentFound = false;
      for (var i=1;i<rows.length;i++) if (String(rows[i][ix.id]||"")===parentId && String(rows[i][ix.post_id]||"")===postId && String(rows[i][ix.status]||"visible").toLowerCase()==="visible") { parentFound=true; break; }
      if (!parentFound) return authError_("PARENT_NOT_FOUND","Komentar yang dibalas tidak ditemukan.",requestId);
    }
    var id = Utilities.getUuid(), now = new Date();
    sheet.appendRow([id,postId,context.userId,parentId,content,"visible",now,now]);
    if (parentId) {
      var vals = sheet.getDataRange().getValues(), idx = headerMap_(vals[0].map(String)), parentUser = "";
      for (var p=1;p<vals.length;p++) if (String(vals[p][idx.id]||"")===parentId) { parentUser=String(vals[p][idx.user_id]||""); break; }
      if (parentUser && parentUser !== context.userId) context.spreadsheet.getSheetByName("NOTIFICATIONS").appendRow([
        Utilities.getUuid(),parentUser,"reply",JSON.stringify({title:"Ada balasan untuk komentarmu",message:context.penName+" membalas komentarmu."}),"",now
      ]);
    }
    return jsonResponse_({ok:true,data:{commentId:id,createdAt:now.toISOString()},requestId:requestId});
  } catch(error) {
    console.error("Add comment failed",{requestId:requestId,message:String(error && error.message ? error.message : error)});
    return authError_("COMMENT_SAVE_FAILED","Komentar belum berhasil disimpan.",requestId);
  } finally { lock.releaseLock(); }
}

function handleDeleteComment_(body, requestId) {
  var lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var context=getAuthenticatedUserContext_(body.sessionToken);
    if(!context) return authError_("UNAUTHENTICATED","Silakan masuk kembali.",requestId);
    var id=String(body.commentId||"").trim(), sheet=context.spreadsheet.getSheetByName("COMMENTS");
    var values=sheet.getDataRange().getValues(), ix=headerMap_(values[0].map(String)), rowNumber=-1;
    for(var i=1;i<values.length;i++) if(String(values[i][ix.id]||"")===id && String(values[i][ix.user_id]||"")===context.userId){rowNumber=i+1;break;}
    if(rowNumber<0) return authError_("NOT_FOUND","Komentar tidak ditemukan atau bukan milikmu.",requestId);
    sheet.getRange(rowNumber,ix.status+1).setValue("deleted");
    return jsonResponse_({ok:true,data:{deleted:true,commentId:id},requestId:requestId});
  } catch(error){return authError_("COMMENT_DELETE_FAILED","Komentar belum berhasil dihapus.",requestId);}
  finally{lock.releaseLock();}
}

function handleRateWork_(body, requestId) {
  var lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var context=getAuthenticatedUserContext_(body.sessionToken);
    if(!context) return authError_("UNAUTHENTICATED","Silakan masuk untuk memberi rating.",requestId);
    var postId=String(body.workId||"").trim(), stars=Number(body.stars);
    if(!postId || postId.length>128 || !Number.isInteger(stars) || stars<1 || stars>5) return authError_("VALIDATION_ERROR","Rating harus 1 sampai 5 bintang.",requestId);
    if(!findPublishedPost_(context.spreadsheet,postId)) return authError_("NOT_FOUND","Karya publik tidak ditemukan.",requestId);
    var sheet=context.spreadsheet.getSheetByName("POST_RATINGS"), values=sheet.getDataRange().getValues(), ix=headerMap_(values[0].map(String)), now=new Date(), found=-1;
    for(var i=1;i<values.length;i++) if(String(values[i][ix.post_id]||"")===postId && String(values[i][ix.user_id]||"")===context.userId){found=i+1;break;}
    if(found>0){sheet.getRange(found,ix.stars+1).setValue(stars);sheet.getRange(found,ix.updated_at+1).setValue(now);}
    else sheet.appendRow([Utilities.getUuid(),postId,context.userId,stars,now]);
    return jsonResponse_({ok:true,data:{stars:stars,updatedAt:now.toISOString()},requestId:requestId});
  } catch(error){return authError_("RATING_SAVE_FAILED","Rating belum berhasil disimpan.",requestId);}
  finally{lock.releaseLock();}
}

function handleReportComment_(body, requestId) {
  var lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var context=getAuthenticatedUserContext_(body.sessionToken);
    if(!context) return authError_("UNAUTHENTICATED","Silakan masuk untuk melaporkan komentar.",requestId);
    var commentId=String(body.commentId||"").trim(), reason=String(body.reason||"Perlu ditinjau moderator").trim();
    if(!commentId || commentId.length>128 || reason.length<3 || reason.length>300) return authError_("VALIDATION_ERROR","Alasan laporan tidak valid.",requestId);
    var comments=context.spreadsheet.getSheetByName("COMMENTS"), rows=comments.getDataRange().getValues(), ix=headerMap_(rows[0].map(String)), target=null;
    for(var i=1;i<rows.length;i++) if(String(rows[i][ix.id]||"")===commentId && String(rows[i][ix.status]||"visible").toLowerCase()==="visible"){target=rows[i];break;}
    if(!target) return authError_("NOT_FOUND","Komentar tidak ditemukan.",requestId);
    if(String(target[ix.user_id]||"")===context.userId) return authError_("SELF_REPORT","Kamu tidak dapat melaporkan komentarmu sendiri.",requestId);
    var reports=context.spreadsheet.getSheetByName("REPORTS"), rv=reports.getDataRange().getValues(), rx=headerMap_(rv[0].map(String));
    for(var r=1;r<rv.length;r++) if(String(rv[r][rx.reporter_id]||"")===context.userId && String(rv[r][rx.target_type]||"")==="comment" && String(rv[r][rx.target_id]||"")===commentId && String(rv[r][rx.status]||"")==="open") return authError_("DUPLICATE_REPORT","Komentar ini sudah pernah kamu laporkan.",requestId);
    var id=Utilities.getUuid(), now=new Date();
    reports.appendRow([id,context.userId,"comment",commentId,reason,"open","","",now]);
    return jsonResponse_({ok:true,data:{reportId:id,createdAt:now.toISOString()},requestId:requestId});
  } catch(error){return authError_("REPORT_SAVE_FAILED","Laporan belum berhasil disimpan.",requestId);}
  finally{lock.releaseLock();}
}

function handleAdminReports_(params, requestId) {
  try {
    var context=getAuthenticatedUserContext_(params.sessionToken);
    if(!context) return authError_("UNAUTHENTICATED","Silakan masuk kembali.",requestId);
    if(context.role!=="owner") return authError_("FORBIDDEN","Hanya Owner yang dapat melihat laporan.",requestId);
    var ss=context.spreadsheet, reports=ss.getSheetByName("REPORTS").getDataRange().getValues(), ri=headerMap_(reports[0].map(String));
    var comments=ss.getSheetByName("COMMENTS").getDataRange().getValues(), ci=headerMap_(comments[0].map(String));
    var users=ss.getSheetByName("USERS").getDataRange().getValues(), ui=headerMap_(users[0].map(String)), names={};
    for(var u=1;u<users.length;u++) names[String(users[u][ui.id]||"")]=String(users[u][ui.display_name]||"Pembaca");
    var items=[];
    for(var i=1;i<reports.length;i++){
      if(String(reports[i][ri.target_type]||"")!=="comment") continue;
      var targetId=String(reports[i][ri.target_id]||""), comment=null;
      for(var j=1;j<comments.length;j++) if(String(comments[j][ci.id]||"")===targetId){comment=comments[j];break;}
      var reportStatus=String(reports[i][ri.status]||"");
      var commentStatus=comment?String(comment[ci.status]||"visible"):"deleted";
      if(reportStatus!=="open" && commentStatus!=="hidden") continue;
      items.push({id:String(reports[i][ri.id]||""),targetType:"comment",targetId:targetId,reason:String(reports[i][ri.reason]||""),status:reportStatus,createdAt:reports[i][ri.created_at] instanceof Date?reports[i][ri.created_at].toISOString():String(reports[i][ri.created_at]||""),comment:comment?{id:targetId,authorName:names[String(comment[ci.user_id]||"")]||"Pembaca",content:String(comment[ci.content]||""),status:commentStatus} : null});
    }
    return jsonResponse_({ok:true,data:{items:items},requestId:requestId});
  }catch(error){return authError_("REPORTS_READ_FAILED","Laporan belum dapat dimuat.",requestId);}
}

function handleDecideReport_(body, requestId) {
  var lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var context=getAuthenticatedUserContext_(body.sessionToken);
    if(!context) return authError_("UNAUTHENTICATED","Silakan masuk kembali.",requestId);
    if(context.role!=="owner") return authError_("FORBIDDEN","Hanya Owner yang dapat memoderasi laporan.",requestId);
    var id=String(body.reportId||"").trim(), decision=String(body.decision||"").trim();
    if(!id || ["hide","restore","dismiss","delete"].indexOf(decision)<0) return authError_("VALIDATION_ERROR","Keputusan moderasi tidak valid.",requestId);
    var ss=context.spreadsheet, reports=ss.getSheetByName("REPORTS"), values=reports.getDataRange().getValues(), ix=headerMap_(values[0].map(String)), row=-1, targetId="", targetType="";
    for(var i=1;i<values.length;i++) if(String(values[i][ix.id]||"")===id){row=i+1;targetId=String(values[i][ix.target_id]||"");targetType=String(values[i][ix.target_type]||"");break;}
    if(row<0) return authError_("NOT_FOUND","Laporan tidak ditemukan.",requestId);
    if(targetType!=="comment") return authError_("UNSUPPORTED_TARGET","Jenis laporan belum didukung.",requestId);
    var comments=ss.getSheetByName("COMMENTS"), cv=comments.getDataRange().getValues(), ci=headerMap_(cv[0].map(String)), commentRow=-1;
    for(var c=1;c<cv.length;c++) if(String(cv[c][ci.id]||"")===targetId){commentRow=c+1;break;}
    if(decision==="hide" || decision==="delete"){
      if(commentRow>0) comments.getRange(commentRow,ci.status+1).setValue(decision==="hide"?"hidden":"deleted");
    } else if(decision==="restore"){
      if(commentRow>0) comments.getRange(commentRow,ci.status+1).setValue("visible");
    }
    reports.getRange(row,ix.status+1).setValue("resolved");
    reports.getRange(row,ix.reviewed_by+1).setValue(context.userId);
    reports.getRange(row,ix.reviewed_at+1).setValue(new Date());
    return jsonResponse_({ok:true,data:{status:"resolved",decision:decision},requestId:requestId});
  }catch(error){return authError_("REPORT_DECISION_FAILED","Keputusan moderasi belum berhasil disimpan.",requestId);}
  finally{lock.releaseLock();}
}

function normalizeEmail_(value) {
  return String(value || "").trim().toLowerCase();
}

function headerMap_(headers) {
  var map = {};
  headers.forEach(function(name, index) { map[String(name)] = index; });
  return map;
}

function hashPassword_(password, salt) {
  // PBKDF2-HMAC-SHA256, one 256-bit output block.
  var key = Utilities.newBlob(String(password)).getBytes();
  var saltBytes = Utilities.newBlob(String(salt)).getBytes().concat([0, 0, 0, 1]);
  var u = Utilities.computeHmacSha256Signature(saltBytes, key);
  var result = u.map(function(byte) { return (byte + 256) % 256; });
  for (var i = 1; i < RT2_AUTH.passwordIterations; i++) {
    u = Utilities.computeHmacSha256Signature(u, key);
    for (var j = 0; j < result.length; j++) {
      result[j] ^= (u[j] + 256) % 256;
    }
  }
  return bytesToHex_(result);
}

function sha256Hex_(value) {
  return bytesToHex_(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(value),
    Utilities.Charset.UTF_8
  ));
}

function bytesToHex_(bytes) {
  return bytes.map(function(byte) {
    var value = (byte + 256) % 256;
    return ("0" + value.toString(16)).slice(-2);
  }).join("");
}

function constantTimeEqual_(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authError_(code, message, requestId) {
  return jsonResponse_({
    ok: false,
    error: { code: code, message: message },
    requestId: requestId
  });
}

function checkLoginRateLimit_(ss, email) {
  var sheet = ss.getSheetByName("LOGIN_ATTEMPTS");
  var values = sheet.getDataRange().getValues();
  var key = "login:" + sha256Hex_(email).slice(0, 24);
  var now = Date.now();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === key) {
      var started = new Date(values[i][2]).getTime();
      if (now - started < RT2_AUTH.loginWindowMinutes * 60000 &&
          Number(values[i][1]) >= RT2_AUTH.maxLoginAttempts) {
        return { allowed: false };
      }
    }
  }
  return { allowed: true };
}

function recordLoginFailure_(ss, email) {
  var sheet = ss.getSheetByName("LOGIN_ATTEMPTS");
  var values = sheet.getDataRange().getValues();
  var key = "login:" + sha256Hex_(email).slice(0, 24);
  var now = new Date();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === key) {
      var started = new Date(values[i][2]).getTime();
      if (Date.now() - started < RT2_AUTH.loginWindowMinutes * 60000) {
        sheet.getRange(i + 1, 2).setValue(Number(values[i][1]) + 1);
        return;
      }
      sheet.getRange(i + 1, 2, 1, 2).setValues([[1, now]]);
      return;
    }
  }
  sheet.appendRow([key, 1, now]);
}

function clearLoginFailures_(ss, email) {
  var sheet = ss.getSheetByName("LOGIN_ATTEMPTS");
  var values = sheet.getDataRange().getValues();
  var key = "login:" + sha256Hex_(email).slice(0, 24);
  for (var i = values.length - 1; i >= 1; i--) {
    if (String(values[i][0]) === key) sheet.deleteRow(i + 1);
  }
}


/** Run once from the Apps Script editor to authorize email verification delivery. */
function authorizeDevelopmentMail_() {
  var remaining = MailApp.getRemainingDailyQuota();
  Logger.log("Development email service authorized; remaining recipients today: " + remaining);
  return remaining;
}


/**
 * ONE-TIME OWNER BOOTSTRAP — DEVELOPMENT ONLY.
 * Run manually from the Apps Script editor after the target email has
 * registered and verified its account. This is not an HTTP/API route.
 * Refuses to run outside the isolated Development spreadsheet or if any
 * Owner already exists. Never changes production data.
 */
function promoteRuangTeduhDevelopmentOwnerOnce() {
  var targetEmail = "walkercrypton@gmail.com";
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getDevelopmentSpreadsheet_();
    if (ss.getName() !== "DATABASE RUANGTEDUH DEV") {
      throw new Error("Dibatalkan: target bukan DATABASE RUANGTEDUH DEV.");
    }

    var users = ss.getSheetByName("USERS");
    var values = users.getDataRange().getValues();
    if (!values.length) throw new Error("Tab USERS belum memiliki header.");
    var ix = headerMap_(values[0].map(String));
    ["id", "email", "role", "status"].forEach(function (key) {
      if (typeof ix[key] !== "number") throw new Error("Kolom USERS tidak lengkap: " + key);
    });

    var ownerCount = 0;
    var targetRow = -1;
    var targetUserId = "";
    for (var i = 1; i < values.length; i++) {
      var role = String(values[i][ix.role] || "").trim().toLowerCase();
      if (role === "owner") ownerCount++;
      if (normalizeEmail_(values[i][ix.email]) === targetEmail) {
        targetRow = i + 1;
        targetUserId = String(values[i][ix.id] || "");
        if (String(values[i][ix.status] || "").trim().toLowerCase() !== "active") {
          throw new Error("Akun target belum aktif. Selesaikan verifikasi email terlebih dahulu.");
        }
      }
    }

    if (ownerCount > 0) {
      throw new Error("Dibatalkan: sudah ada akun Owner. Tidak ada perubahan dilakukan.");
    }
    if (targetRow < 0) {
      throw new Error("Akun Owner target belum terdaftar. Tidak ada perubahan dilakukan.");
    }

    users.getRange(targetRow, ix.role + 1).setValue("owner");
    var audit = ss.getSheetByName("AUDIT_LOGS");
    if (audit) {
      audit.appendRow([
        Utilities.getUuid(),
        "system-bootstrap",
        "development_owner_bootstrap",
        "user",
        targetUserId,
        JSON.stringify({ email: targetEmail, environment: "development" }),
        new Date()
      ]);
    }

    Logger.log("SUCCESS: " + targetEmail + " sekarang Owner pada DATABASE RUANGTEDUH DEV.");
    return { ok: true, email: targetEmail, role: "owner", environment: "development" };
  } finally {
    lock.releaseLock();
  }
}
