import {
  isSavedProject,
  normalizeProjectDraft,
  normalizeSavedProject,
} from "./project-schema";
import type { SavedProject, SavedProjectDraft } from "./project-schema";

export type { SavedProject, SavedProjectDraft } from "./project-schema";

const STORAGE_KEY = "project-planner.saved-projects.v1";
export const PROJECTS_CHANGED_EVENT = "project-planner:projects-changed";

function getStorage() {
  if (typeof window === "undefined") {
    throw new Error("Projects can only be accessed in a browser.");
  }

  try {
    return window.localStorage;
  } catch {
    throw new Error("Browser storage is unavailable for saved projects.");
  }
}

export function getSavedProjects(): SavedProject[] {
  const storage = getStorage();
  let serialized: string | null;

  try {
    serialized = storage.getItem(STORAGE_KEY);
  } catch {
    throw new Error("Saved projects could not be read from browser storage.");
  }

  if (serialized === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("Saved project data is invalid and could not be loaded.");
  }

  if (!Array.isArray(parsed) || !parsed.every(isSavedProject)) {
    throw new Error("Saved project data is invalid and could not be loaded.");
  }

  return parsed.map(normalizeSavedProject).sort(
    (first, second) =>
      Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
  );
}

export function getSavedProject(projectId: string): SavedProject | null {
  return getSavedProjects().find((project) => project.id === projectId) ?? null;
}

export function deleteSavedProject(projectId: string): boolean {
  const storage = getStorage();
  const projects = getSavedProjects();
  const nextProjects = projects.filter((project) => project.id !== projectId);

  if (nextProjects.length === projects.length) {
    return false;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextProjects));
  } catch {
    throw new Error(
      "This project could not be deleted from browser storage.",
    );
  }

  window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  return true;
}

export function saveProject(
  draft: SavedProjectDraft,
  projectId?: string,
): SavedProject {
  const storage = getStorage();
  const projects = getSavedProjects();
  const existingProject = projectId
    ? projects.find((project) => project.id === projectId)
    : undefined;
  const now = new Date().toISOString();
  const normalizedDraft = normalizeProjectDraft({
    ...draft,
    progressStatus:
      draft.progressStatus ?? existingProject?.progressStatus ?? "pending",
  });

  if (!projectId && typeof window.crypto.randomUUID !== "function") {
    throw new Error("This browser cannot create a unique project ID.");
  }

  const savedProject: SavedProject = {
    ...normalizedDraft,
    id: existingProject?.id ?? projectId ?? window.crypto.randomUUID(),
    createdAt: existingProject?.createdAt ?? now,
    updatedAt: now,
  };
  const nextProjects = [
    savedProject,
    ...projects.filter((project) => project.id !== savedProject.id),
  ];

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextProjects));
  } catch {
    throw new Error(
      "This project could not be saved. Check that browser storage is enabled and has space.",
    );
  }

  window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  return savedProject;
}

export function clearSavedProjects(): number {
  const storage = getStorage();
  const projects = getSavedProjects();

  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    throw new Error("Saved projects could not be removed from browser storage.");
  }

  window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  return projects.length;
}
