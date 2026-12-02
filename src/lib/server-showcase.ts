import "server-only";

import type { WithId } from "mongodb";
import { getProjectPlannerDatabase } from "./mongodb";
import type { ShowcaseProject } from "./showcase-schema";

type StoredShowcaseProject = ShowcaseProject & {
  ownerId: string;
};

let showcaseIndexPromise: Promise<string> | undefined;

export async function getUserShowcaseCollection() {
  const database = await getProjectPlannerDatabase();
  const collection =
    database.collection<StoredShowcaseProject>("userShowcaseProjects");

  if (!showcaseIndexPromise) {
    showcaseIndexPromise = collection.createIndex(
      { ownerId: 1, id: 1 },
      { unique: true },
    );
  }

  try {
    await showcaseIndexPromise;
  } catch (error) {
    showcaseIndexPromise = undefined;
    throw error;
  }

  return collection;
}

export function toShowcaseProject(
  document: WithId<StoredShowcaseProject>,
): ShowcaseProject {
  return {
    id: document.id,
    title: document.title,
    description: document.description,
    imageDataUrl: document.imageDataUrl,
    liveUrl: document.liveUrl,
    links: document.links.map((link) => ({
      label: link.label,
      url: link.url,
    })),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}
