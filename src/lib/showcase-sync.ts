import {
  isShowcaseProject,
  type ShowcaseProject,
  type ShowcaseProjectDraft,
} from "./showcase-schema";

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
        ? "The showcase service returned an invalid response."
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

export async function getSyncedShowcaseProjects(): Promise<ShowcaseProject[]> {
  const response = await fetch("/api/showcase", { cache: "no-store" });
  const body = await readApiResponse(
    response,
    "Your showcase projects could not be loaded.",
  );

  if (
    !isRecord(body) ||
    !Array.isArray(body.projects) ||
    !body.projects.every(isShowcaseProject)
  ) {
    throw new Error("The showcase service returned invalid project data.");
  }

  return body.projects;
}

export async function saveSyncedShowcaseProject(
  draft: ShowcaseProjectDraft,
  projectId?: string,
): Promise<ShowcaseProject> {
  const response = await fetch("/api/showcase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ project: draft, projectId }),
  });
  const body = await readApiResponse(
    response,
    "Your showcase project could not be saved to your account.",
  );

  if (!isRecord(body) || !isShowcaseProject(body.project)) {
    throw new Error("The showcase service returned invalid project data.");
  }

  return body.project;
}

export async function deleteSyncedShowcaseProject(
  projectId: string,
): Promise<void> {
  const response = await fetch(
    `/api/showcase/${encodeURIComponent(projectId)}`,
    { method: "DELETE" },
  );
  const body = await readApiResponse(
    response,
    "Your showcase project could not be removed from your account.",
  );

  if (!isRecord(body) || body.deleted !== true) {
    throw new Error("The showcase service returned an invalid delete response.");
  }
}
