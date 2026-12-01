import { getSavedProjects } from "./project-storage";
import {
  isSavedProject,
  type SavedProject,
  type SavedProjectDraft,
} from "./project-schema";

type GuestImportResult = {
  importedCount: number;
  alreadyPresentCount: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readApiResponse(
  response: Response,
  fallbackMessage: string,
): Promise<unknown> {
  let body: unknown;

  try {
    body = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? "The project service returned an invalid response."
        : fallbackMessage,
    );
  }

  if (!response.ok) {
    throw new Error(
      isRecord(body) && typeof body.error === "string"
        ? body.error
        : fallbackMessage,
    );
  }

  return body;
}

export async function getSyncedProjects(): Promise<SavedProject[]> {
  const response = await fetch("/api/projects", { cache: "no-store" });
  const body = await readApiResponse(
    response,
    "Your account projects could not be loaded.",
  );

  if (
    !isRecord(body) ||
    !Array.isArray(body.projects) ||
    !body.projects.every(isSavedProject)
  ) {
    throw new Error("The project service returned invalid project data.");
  }

  return body.projects;
}

export async function getSyncedProject(
  projectId: string,
): Promise<SavedProject | null> {
  const response = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}`,
    { cache: "no-store" },
  );

  if (response.status === 404) {
    return null;
  }

  const body = await readApiResponse(
    response,
    "Your project could not be loaded.",
  );

  if (!isRecord(body) || !isSavedProject(body.project)) {
    throw new Error("The project service returned invalid project data.");
  }

  return body.project;
}

export async function saveSyncedProject(
  draft: SavedProjectDraft,
  projectId?: string,
): Promise<SavedProject> {
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ project: draft, projectId }),
  });
  const body = await readApiResponse(
    response,
    "Your project could not be saved to your account.",
  );

  if (!isRecord(body) || !isSavedProject(body.project)) {
    throw new Error("The project service returned invalid project data.");
  }

  return body.project;
}

export async function deleteSyncedProject(projectId: string): Promise<void> {
  const response = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}`,
    { method: "DELETE" },
  );
  const body = await readApiResponse(
    response,
    "Your project could not be deleted from your account.",
  );

  if (!isRecord(body) || body.deleted !== true) {
    throw new Error("The project service returned an invalid delete response.");
  }
}

export async function importGuestProjects(): Promise<GuestImportResult> {
  const projects = getSavedProjects();
  if (projects.length === 0) {
    throw new Error("There are no guest projects to import.");
  }

  const maxBatchCount = 20;
  const maxBatchBytes = 1_800_000;
  const batches: SavedProject[][] = [];
  let batch: SavedProject[] = [];
  let batchBytes = 0;
  const encoder = new TextEncoder();

  for (const project of projects) {
    const projectBytes = encoder.encode(JSON.stringify(project)).byteLength;
    if (projectBytes > maxBatchBytes) {
      throw new Error(
        `Project "${project.title}" is too large to import. Export it from Settings to keep a backup.`,
      );
    }

    if (
      batch.length > 0 &&
      (batch.length >= maxBatchCount || batchBytes + projectBytes > maxBatchBytes)
    ) {
      batches.push(batch);
      batch = [];
      batchBytes = 0;
    }

    batch.push(project);
    batchBytes += projectBytes;
  }
  if (batch.length > 0) {
    batches.push(batch);
  }

  let importedCount = 0;
  let alreadyPresentCount = 0;

  try {
    for (const projectBatch of batches) {
      const response = await fetch("/api/projects/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projects: projectBatch,
        }),
      });
      const body = await readApiResponse(
        response,
        "Guest projects could not be imported.",
      );

      if (
        !isRecord(body) ||
        typeof body.importedCount !== "number" ||
        typeof body.alreadyPresentCount !== "number"
      ) {
        throw new Error("The project service returned invalid import results.");
      }

      importedCount += body.importedCount;
      alreadyPresentCount += body.alreadyPresentCount;
    }
  } catch (error) {
    if (importedCount > 0) {
      throw new Error(
        `Imported ${importedCount} project${importedCount === 1 ? "" : "s"} before the import stopped. Your browser copies are unchanged, so you can safely retry.`,
        { cause: error },
      );
    }

    throw error;
  }

  return { importedCount, alreadyPresentCount };
}
