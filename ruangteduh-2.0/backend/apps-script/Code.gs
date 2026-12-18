/**
 * RUANGTEDUH 2.0 — DEVELOPMENT DATABASE BOOTSTRAP
 *
 * Creates/validates an isolated DEVELOPMENT spreadsheet only.
 * No doGet/doPost API is included. No existing rows are cleared or deleted.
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

    if (action !== "health") {
      return jsonResponse_({
        ok: false,
        error: { code: "NOT_FOUND", message: "Rute Development tidak ditemukan." },
        requestId: requestId,
      });
    }

    const status = getDevelopmentDatabaseStatus();
    return jsonResponse_({
      ok: status.ok,
      data: {
        service: "RuangTeduh 2.0 Development API",
        environment: status.environment,
        schemaVersion: RT2_BOOTSTRAP.schemaVersion,
        database: {
          connected: true,
          name: status.spreadsheetName,
          expectedTabs: status.expectedTabs,
          existingTabs: status.existingTabs,
          schemaValid: status.ok,
          invalidTabs: status.invalidTabs,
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
        authorPenName: String(row[index.author_name] || ""),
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
