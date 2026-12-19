export interface ApiSuccess<T> {
  ok: true;
  data: T;
  requestId: string;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface PublicWorkSummary {
  id: string;
  title: string;
  summary: string;
  category: string;
  mood: string;
  authorPenName: string;
  authorId: string;
  authorBio: string;
  authorAvatarUrl: string;
  publishedAt: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}


export interface PublicWorkChapter {
  id: string;
  number: number;
  title: string;
  content: string;
}

export interface PublicWorkDetail extends PublicWorkSummary {
  content: string;
  chapters: PublicWorkChapter[];
}

export interface PublicAuthorProfile {
  id: string;
  penName: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  publishedWorksCount: number;
  works: Array<{
    id: string;
    title: string;
    summary: string;
    category: string;
    mood: string;
    publishedAt: string;
  }>;
}
