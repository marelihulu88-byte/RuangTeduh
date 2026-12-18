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
