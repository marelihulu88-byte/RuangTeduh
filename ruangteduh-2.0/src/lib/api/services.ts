import { apiRequest } from "./client";
import type { Pagination, PublicWorkSummary } from "./contracts";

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

export function updateMyProfile(input: { penName: string; bio: string }): Promise<MemberProfileDto> {
  return apiRequest<MemberProfileDto>("/api/v1/account/profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function getMyNotifications(): Promise<{ items: MemberNotificationDto[]; pagination: Pagination }> {
  return apiRequest<{ items: MemberNotificationDto[]; pagination: Pagination }>("/api/v1/account/notifications");
}

export function markMyNotificationRead(notificationId: string): Promise<{ readAt: string }> {
  return apiRequest<{ readAt: string }>(`/api/v1/account/notifications/${encodeURIComponent(notificationId)}/read`, { method: "POST" });
}

export function submitWorkRevision(workId: string): Promise<{ revisionId: string; status: "pending" }> {
  return apiRequest<{ revisionId: string; status: "pending" }>(`/api/v1/studio/works/${encodeURIComponent(workId)}/submit`, { method: "POST" });
}

export function addWorkComment(workId: string, content: string, parentId?: string): Promise<{ commentId: string }> {
  return apiRequest<{ commentId: string }>(`/api/v1/works/${encodeURIComponent(workId)}/comments`, {
    method: "POST",
    body: JSON.stringify({ content, parentId }),
  });
}

export function rateWork(workId: string, stars: number): Promise<{ stars: number; updatedAt: string }> {
  return apiRequest<{ stars: number; updatedAt: string }>(`/api/v1/works/${encodeURIComponent(workId)}/rating`, {
    method: "PUT",
    body: JSON.stringify({ stars }),
  });
}

export function followAuthor(authorId: string): Promise<{ following: true }> {
  return apiRequest<{ following: true }>(`/api/v1/authors/${encodeURIComponent(authorId)}/follow`, { method: "POST" });
}

export function reportComment(commentId: string, reason: string): Promise<{ reportId: string }> {
  return apiRequest<{ reportId: string }>(`/api/v1/comments/${encodeURIComponent(commentId)}/reports`, {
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
