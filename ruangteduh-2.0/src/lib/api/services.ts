import { apiRequest } from "./client";
import type { Pagination, PublicAuthorProfile, PublicWorkDetail, PublicWorkSummary } from "./contracts";

export interface SearchWorksResult {
  items: PublicWorkSummary[];
  pagination: Pagination;
}

export interface MemberNotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
}

export interface MemberProfileDto {
  id: string;
  email: string;
  penName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  role: "member" | "owner";
}

export interface AdminOverviewDto {
  pendingRevisions: number;
  openReports: number;
  publishedWorks: number;
  activeMembers: number;
}

export function searchPublicWorks(filters: {
  q?: string;
  category?: string;
  mood?: string;
  page?: number;
  pageSize?: number;
}): Promise<SearchWorksResult> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  return apiRequest<SearchWorksResult>(`/api/v1/discovery/search?${query.toString()}`);
}

export function getMyProfile(): Promise<MemberProfileDto> {
  return apiRequest<MemberProfileDto>("/api/v1/account/profile");
}

export function updateMyProfile(input: { penName: string; bio: string; avatarData?: string; coverData?: string }): Promise<MemberProfileDto> {
  return apiRequest<MemberProfileDto>("/api/v1/account/profile", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getMyNotifications(): Promise<{ items: MemberNotificationDto[]; pagination: Pagination }> {
  return apiRequest<{ items: MemberNotificationDto[]; pagination: Pagination }>("/api/v1/account/notifications");
}

export function markMyNotificationRead(notificationId: string): Promise<{ readAt: string; updated?: number }> {
  return apiRequest<{ readAt: string; updated?: number }>("/api/v1/account/notifications/read", {
    method: "POST",
    body: JSON.stringify({ id: notificationId }),
  });
}

export function submitWorkRevision(workId: string): Promise<{ revisionId: string; status: "pending" }> {
  return apiRequest<{ revisionId: string; status: "pending" }>(`/api/v1/studio/works/${encodeURIComponent(workId)}/submit`, { method: "POST" });
}

export interface CommunityCommentDto { id: string; workId: string; parentId: string | null; authorId: string; isMine?: boolean; authorName: string; content: string; createdAt: string; }
export interface CommunityRatingDto { average: number; count: number; myRating: number | null; }
export interface CommunityReportDto { id: string; targetType: string; targetId: string; reason: string; status: string; createdAt: string; comment: { id: string; authorName: string; content: string; status: string } | null; }

export function getPublicCommunity(workId: string): Promise<{ comments: CommunityCommentDto[]; rating: CommunityRatingDto }> {
  return apiRequest(`/api/v1/public/works/${encodeURIComponent(workId)}/community`);
}

export function addWorkComment(workId: string, content: string, parentId?: string): Promise<{ commentId: string; createdAt: string }> {
  return apiRequest<{ commentId: string; createdAt: string }>(`/api/v1/works/${encodeURIComponent(workId)}/comments`, {
    method: "POST",
    body: JSON.stringify({ content, parentId }),
  });
}

export function rateWork(workId: string, stars: number): Promise<{ stars: number; updatedAt: string }> {
  return apiRequest<{ stars: number; updatedAt: string }>(`/api/v1/works/${encodeURIComponent(workId)}/rating`, {
    method: "POST",
    body: JSON.stringify({ stars }),
  });
}

export function getMyFollowedAuthors(): Promise<{ authorIds: string[] }> {
  return apiRequest<{ authorIds: string[] }>("/api/v1/account/follows");
}

export function setAuthorFollow(authorId: string, following: boolean): Promise<{ authorId: string; following: boolean }> {
  return apiRequest<{ authorId: string; following: boolean }>(`/api/v1/authors/${encodeURIComponent(authorId)}/follow`, {
    method: "POST",
    body: JSON.stringify({ following }),
  });
}

export function deleteWorkComment(commentId: string): Promise<{ deleted: true; commentId: string }> {
  return apiRequest(`/api/v1/comments/${encodeURIComponent(commentId)}/delete`, { method: "POST", body: JSON.stringify({}) });
}

export function reportComment(commentId: string, reason: string): Promise<{ reportId: string; createdAt: string }> {
  return apiRequest<{ reportId: string; createdAt: string }>(`/api/v1/comments/${encodeURIComponent(commentId)}/reports`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function getAdminOverview(): Promise<AdminOverviewDto> {
  return apiRequest<AdminOverviewDto>("/api/v1/admin/overview");
}

export function decideRevision(revisionId: string, decision: "approve" | "request_changes", note: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/api/v1/admin/revisions/${encodeURIComponent(revisionId)}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, note }),
  });
}


export function registerAccount(input: { email: string; password: string; penName: string }): Promise<{ verificationRequired: true; email: string; message: string }> {
  return apiRequest<{ verificationRequired: true; email: string; message: string }>("/api/v1/auth/register", { method: "POST", body: JSON.stringify(input) });
}

export function loginAccount(input: { email: string; password: string }): Promise<{ account: MemberProfileDto }> {
  return apiRequest<{ account: MemberProfileDto }>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(input) });
}

export function logoutAccount(): Promise<{ loggedOut: true }> {
  return apiRequest<{ loggedOut: true }>("/api/v1/auth/logout", { method: "POST" });
}

export function getAccountMe(): Promise<MemberProfileDto> {
  return apiRequest<MemberProfileDto>("/api/v1/account/me");
}

export function saveFavorite(workId: string, favorite: boolean): Promise<{ favorite: boolean }> {
  return apiRequest<{ favorite: boolean }>(`/api/v1/account/library/favorites/${encodeURIComponent(workId)}`, {
    method: "PUT",
    body: JSON.stringify({ favorite }),
  });
}

export function saveReadingBookmark(workId: string, position: { chapterId?: string; page: number }): Promise<{ savedAt: string }> {
  return apiRequest<{ savedAt: string }>(`/api/v1/account/library/bookmarks/${encodeURIComponent(workId)}`, {
    method: "PUT",
    body: JSON.stringify(position),
  });
}

export function saveAccountPreferences(input: { atmosphere: string; audioMode: string; musicVolume: number; natureVolume: number; fontSize: number }): Promise<{ savedAt: string }> {
  return apiRequest<{ savedAt: string }>("/api/v1/account/preferences", { method: "PUT", body: JSON.stringify(input) });
}

export function getMoodOfDay(): Promise<{ date: string; quote: string; reflection: string; recommendedWork: PublicWorkSummary | null }> {
  return apiRequest<{ date: string; quote: string; reflection: string; recommendedWork: PublicWorkSummary | null }>("/api/v1/editorial/mood-of-day");
}

export function getMoodArchive(page = 1): Promise<{ items: Array<{ date: string; quote: string; reflection: string }>; pagination: Pagination }> {
  return apiRequest<{ items: Array<{ date: string; quote: string; reflection: string }>; pagination: Pagination }>("/api/v1/editorial/mood-archive?page=" + encodeURIComponent(String(page)));
}

export function getAdminReports(): Promise<{ items: CommunityReportDto[] }> {
  return apiRequest<{ items: CommunityReportDto[] }>("/api/v1/admin/reports");
}

export function decideReport(reportId: string, decision: "hide" | "restore" | "dismiss" | "delete", note: string): Promise<{ status: string; decision: string }> {
  return apiRequest<{ status: string; decision: string }>(`/api/v1/admin/reports/${encodeURIComponent(reportId)}/decision`, {
    method: "POST",
    body: JSON.stringify({ decision, note }),
  });
}

export function getAdminCms(): Promise<{ revisionId: string; status: "draft" | "published"; content: Record<string, unknown> }> {
  return apiRequest<{ revisionId: string; status: "draft" | "published"; content: Record<string, unknown> }>("/api/v1/admin/cms");
}

export function saveAdminCmsDraft(content: Record<string, unknown>): Promise<{ revisionId: string; status: "draft" }> {
  return apiRequest<{ revisionId: string; status: "draft" }>("/api/v1/admin/cms", { method: "PUT", body: JSON.stringify({ content }) });
}

export function publishAdminCms(revisionId: string): Promise<{ status: "published"; publishedAt: string }> {
  return apiRequest<{ status: "published"; publishedAt: string }>("/api/v1/admin/cms/publish", { method: "POST", body: JSON.stringify({ revisionId }) });
}

export function saveMoodOfDay(input: { date: string; quote: string; reflection: string; recommendedWorkId: string }): Promise<{ status: "draft" | "published"; revisionId: string }> {
  return apiRequest<{ status: "draft" | "published"; revisionId: string }>("/api/v1/admin/editorial/mood", { method: "PUT", body: JSON.stringify(input) });
}


/** Read-only public catalogue; server must return published public works only. */
export function getPublicWorks(filters: {
  q?: string;
  category?: string;
  mood?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<SearchWorksResult> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  const suffix = query.toString();
  return apiRequest<SearchWorksResult>(`/api/v1/public/works${suffix ? `?${suffix}` : ""}`);
}

/** Read one public work and its chapters; private and pending works must return NOT_FOUND. */
export function getPublicWork(workId: string): Promise<PublicWorkDetail> {
  if (!workId.trim() || workId.length > 128) {
    throw new Error("ID karya tidak valid.");
  }
  return apiRequest<PublicWorkDetail>(`/api/v1/public/works/${encodeURIComponent(workId)}`);
}

export interface OwnerModerationItem {
  id: string;
  title: string;
  category: string;
  mood: string;
  content: string;
  authorName: string;
  submittedAt: string;
}

export function getOwnerModerationQueue(): Promise<{ items: OwnerModerationItem[]; total: number }> {
  return apiRequest<{ items: OwnerModerationItem[]; total: number }>("/api/v1/admin/moderation/queue");
}

export function decideOwnerModeration(input: { id: string; decision: "approve" | "request_changes" | "reject"; note?: string }): Promise<{ id: string; decision: string; status: string; visibility: string; decidedAt: string }> {
  return apiRequest<{ id: string; decision: string; status: string; visibility: string; decidedAt: string }>("/api/v1/admin/moderation/decision", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface WriterDraftDto {
  id: string;
  title: string;
  category: string;
  mood: string;
  content: string;
  updatedAt: string;
}

export interface WriterWorkStatusDto {
  id: string;
  title: string;
  status: string;
  updatedAt: string;
  reviewNote: string;
}

export function getMyWorkStatuses(): Promise<{ items: WriterWorkStatusDto[] }> {
  return apiRequest<{ items: WriterWorkStatusDto[] }>("/api/v1/studio/work-status");
}

export function getMyDrafts(): Promise<{ items: WriterDraftDto[] }> {
  return apiRequest<{ items: WriterDraftDto[] }>("/api/v1/studio/drafts");
}

export function saveMyDraft(input: { id?: string; title: string; category: string; mood: string; content: string }, showLoading = true): Promise<{ draft: WriterDraftDto }> {
  return apiRequest<{ draft: WriterDraftDto }>("/api/v1/studio/drafts", {
    method: "POST",
    body: JSON.stringify(input),
  }, 25000, showLoading);
}

export function deleteMyDraft(id: string): Promise<{ deleted: true; id: string }> {
  return apiRequest<{ deleted: true; id: string }>("/api/v1/studio/drafts/delete", {
    method: "POST",
    body: JSON.stringify({ id }),
  });
}

export function submitMyDraft(id: string, showLoading = true): Promise<{ id: string; status: "pending_review"; submittedAt: string }> {
  return apiRequest<{ id: string; status: "pending_review"; submittedAt: string }>("/api/v1/studio/drafts/submit", {
    method: "POST",
    body: JSON.stringify({ id }),
  }, 12000, showLoading);
}

/** Read a public author profile and only their published public works. */
export function getPublicAuthor(authorId: string): Promise<PublicAuthorProfile> {
  if (!authorId.trim() || authorId.length > 128) throw new Error("ID profil penulis tidak valid.");
  return apiRequest<PublicAuthorProfile>(`/api/v1/public/authors/${encodeURIComponent(authorId)}`);
}
