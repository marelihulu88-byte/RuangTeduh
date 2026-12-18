export type UserRole = "member" | "owner";
export type WorkStatus =
  | "draft"
  | "submitted"
  | "changes_requested"
  | "approved"
  | "published"
  | "rejected"
  | "archived";

export type WorkVisibility = "private" | "public";

export interface AuthorProfile {
  id: string;
  userId: string;
  penName: string;
  bio: string;
  avatarUrl: string | null;
}

export interface Work {
  id: string;
  authorId: string;
  title: string;
  summary: string;
  category: string;
  mood: string;
  visibility: WorkVisibility;
  status: WorkStatus;
  publishedRevisionId: string | null;
  updatedAt: string;
}

export interface WorkChapter {
  id: string;
  title: string;
  content: string;
}

export interface WorkRevision {
  id: string;
  workId: string;
  revisionNumber: number;
  content: string;
  chapters?: WorkChapter[];
  reviewStatus: "pending" | "approved" | "changes_requested";
  createdAt: string;
}

export interface Comment {
  id: string;
  workId: string;
  authorId: string;
  parentId: string | null;
  content: string;
  status: "visible" | "hidden";
  createdAt: string;
}

export interface DevelopmentDataset {
  authors: AuthorProfile[];
  works: Work[];
  revisions: WorkRevision[];
  comments: Comment[];
}
