export type ProjectProgressStatus = "pending" | "completed";

export type SavedProject = {
  id: string;
  title: string;
  brief: string;
  status?: "draft" | "planned";
  progressStatus?: ProjectProgressStatus;
  mode: "idea" | "client";
  projectType: string;
  businessType: string | null;
  scope: string[];
  stack: {
    frontend: string;
    backend: string;
    database: string;
    services: string;
  };
  openQuestions: string[];
  createdAt: string;
  updatedAt: string;
};

export type SavedProjectDraft = Omit<
  SavedProject,
  "id" | "createdAt" | "updatedAt"
>;

export function isProjectId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function isProjectProgressStatus(
  value: unknown,
): value is ProjectProgressStatus {
  return value === "pending" || value === "completed";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength;
}

function isStringArray(
  value: unknown,
  maxItems: number,
  maxItemLength: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((item) => isString(item, maxItemLength))
  );
}

export function isSavedProjectDraft(
  value: unknown,
): value is SavedProjectDraft {
  if (!isRecord(value) || !isRecord(value.stack)) {
    return false;
  }

  return (
    isString(value.title, 240) &&
    isString(value.brief, 20000) &&
    (value.status === undefined ||
      value.status === "draft" ||
      value.status === "planned") &&
    (value.progressStatus === undefined ||
      isProjectProgressStatus(value.progressStatus)) &&
    (value.mode === "idea" || value.mode === "client") &&
    isString(value.projectType, 200) &&
    (value.businessType === null || isString(value.businessType, 200)) &&
    isStringArray(value.scope, 40, 2000) &&
    isString(value.stack.frontend, 500) &&
    isString(value.stack.backend, 500) &&
    isString(value.stack.database, 500) &&
    isString(value.stack.services, 500) &&
    isStringArray(value.openQuestions, 40, 2000)
  );
}

export function isSavedProject(value: unknown): value is SavedProject {
  if (!isRecord(value)) {
    return false;
  }

  const id = value.id;
  const createdAt = value.createdAt;
  const updatedAt = value.updatedAt;

  return (
    isSavedProjectDraft(value) &&
    isProjectId(id) &&
    isString(createdAt, 64) &&
    Number.isFinite(Date.parse(createdAt)) &&
    isString(updatedAt, 64) &&
    Number.isFinite(Date.parse(updatedAt))
  );
}

export function normalizeProjectDraft(
  project: SavedProjectDraft,
): SavedProjectDraft {
  return {
    title: project.title,
    brief: project.brief,
    status: project.status ?? "planned",
    progressStatus: project.progressStatus ?? "pending",
    mode: project.mode,
    projectType: project.projectType,
    businessType: project.businessType,
    scope: [...project.scope],
    stack: {
      frontend: project.stack.frontend,
      backend: project.stack.backend,
      database: project.stack.database,
      services: project.stack.services,
    },
    openQuestions: [...project.openQuestions],
  };
}

export function normalizeSavedProject(project: SavedProject): SavedProject {
  return {
    ...normalizeProjectDraft(project),
    id: project.id,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}
