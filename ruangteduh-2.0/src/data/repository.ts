import { developmentDataset } from "./mock";
import type { Work } from "./types";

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

export function getDevelopmentDataset() {
  if (!import.meta.env.DEV) {
    throw new Error("Development fixtures are disabled outside development mode.");
  }

  return developmentDataset;
}
