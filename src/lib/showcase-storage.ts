import { isProjectId } from "./project-schema";
import {
  isShowcaseProject,
  normalizeShowcaseProjectDraft,
  type ShowcaseProject,
  type ShowcaseProjectDraft,
} from "./showcase-schema";

export type { ShowcaseLink, ShowcaseProject, ShowcaseProjectDraft } from "./showcase-schema";

const STORAGE_KEY = "project-planner.showcase-projects.v1";
export const SHOWCASE_CHANGED_EVENT = "project-planner:showcase-changed";

function getStorage() {
  if (typeof window === "undefined") {
    throw new Error("Showcase projects can only be accessed in a browser.");
  }

  try {
    return window.localStorage;
  } catch {
    throw new Error("Browser storage is unavailable for showcase projects.");
  }
}

export function getShowcaseProjects(): ShowcaseProject[] {
  const storage = getStorage();
  let serialized: string | null;

  try {
    serialized = storage.getItem(STORAGE_KEY);
  } catch {
    throw new Error("Showcase projects could not be read from browser storage.");
  }

  if (serialized === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("Showcase project data is invalid and could not be loaded.");
  }

  if (!Array.isArray(parsed) || !parsed.every(isShowcaseProject)) {
    throw new Error("Showcase project data is invalid and could not be loaded.");
  }

  return [...parsed].sort(
    (first, second) =>
      Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
  );
}

export function saveShowcaseProject(
  draft: ShowcaseProjectDraft,
  projectId?: string,
): ShowcaseProject {
  const storage = getStorage();
  const projects = getShowcaseProjects();
  const existingProject = projectId
    ? projects.find((project) => project.id === projectId)
    : undefined;

  if (projectId && !isProjectId(projectId)) {
    throw new Error("The showcase project ID is invalid.");
  }

  if (!projectId && typeof window.crypto.randomUUID !== "function") {
    throw new Error("This browser cannot create a unique project ID.");
  }

  const now = new Date().toISOString();
  const project: ShowcaseProject = {
    ...normalizeShowcaseProjectDraft(draft),
    id: existingProject?.id ?? projectId ?? window.crypto.randomUUID(),
    createdAt: existingProject?.createdAt ?? now,
    updatedAt: now,
  };
  const nextProjects = [
    project,
    ...projects.filter((item) => item.id !== project.id),
  ];

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextProjects));
  } catch {
    throw new Error(
      "This showcase project could not be saved. Remove a large image or check browser storage space.",
    );
  }

  window.dispatchEvent(new Event(SHOWCASE_CHANGED_EVENT));
  return project;
}

export function deleteShowcaseProject(projectId: string): boolean {
  if (!isProjectId(projectId)) {
    throw new Error("The showcase project ID is invalid.");
  }

  const storage = getStorage();
  const projects = getShowcaseProjects();
  const nextProjects = projects.filter((project) => project.id !== projectId);

  if (nextProjects.length === projects.length) {
    return false;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextProjects));
  } catch {
    throw new Error(
      "This showcase project could not be removed from browser storage.",
    );
  }

  window.dispatchEvent(new Event(SHOWCASE_CHANGED_EVENT));
  return true;
}
