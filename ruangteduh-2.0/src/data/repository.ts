import { developmentDataset } from "./mock";
import type { DevelopmentDataset, Work } from "./types";

const emptyDataset: DevelopmentDataset = {
  authors: [],
  works: [],
  revisions: [],
  comments: [],
};

/**
 * Development-only data access.
 * This module intentionally has no network calls and no production endpoint.
 */
export function getPublicDevelopmentWorks(): Work[] {
  if (!import.meta.env.DEV) {
    return [];
  }

  return developmentDataset.works.filter(
    (work) => work.status === "published" && work.visibility === "public",
  );
}

export function getDevelopmentDataset(): DevelopmentDataset {
  return import.meta.env.DEV ? developmentDataset : emptyDataset;
}
