import "server-only";

import type { WithId } from "mongodb";
import { getProjectPlannerDatabase } from "./mongodb";
import type { SavedProject } from "./project-schema";

type StoredProject = SavedProject & {
  ownerId: string;
};

let projectIndexPromise: Promise<string> | undefined;

export async function getUserProjectsCollection() {
  const database = await getProjectPlannerDatabase();
  const collection = database.collection<StoredProject>("userProjects");

  if (!projectIndexPromise) {
    projectIndexPromise = collection.createIndex(
      { ownerId: 1, id: 1 },
      { unique: true },
    );
  }

  try {
    await projectIndexPromise;
  } catch (error) {
    projectIndexPromise = undefined;
    throw error;
  }

  return collection;
}

export function toSavedProject(
  document: WithId<StoredProject>,
): SavedProject {
  return {
    id: document.id,
    title: document.title,
    brief: document.brief,
    status: document.status ?? "planned",
    progressStatus: document.progressStatus ?? "pending",
    mode: document.mode,
    projectType: document.projectType,
    businessType: document.businessType,
    scope: document.scope,
    stack: document.stack,
    openQuestions: document.openQuestions,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}
