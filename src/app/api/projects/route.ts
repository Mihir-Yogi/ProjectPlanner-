import { getAuthenticatedUserId, isRecord, projectApiResponse, readJsonBody } from "@/lib/project-api-utils";
import { getUserProjectsCollection, toSavedProject } from "@/lib/server-projects";
import {
  isProjectId,
  isSavedProjectDraft,
  normalizeProjectDraft,
  type SavedProject,
} from "@/lib/project-schema";

export async function GET() {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse({ error: "Sign in to access synced projects." }, 401);
  }

  try {
    const collection = await getUserProjectsCollection();
    const documents = await collection
      .find({ ownerId })
      .sort({ updatedAt: -1 })
      .toArray();

    return projectApiResponse({
      projects: documents.map(toSavedProject),
    });
  } catch (error) {
    console.error("Could not load the signed-in user's projects.", error);
    return projectApiResponse(
      { error: "Your synced projects could not be loaded." },
      500,
    );
  }
}

export async function POST(request: Request) {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse({ error: "Sign in to save synced projects." }, 401);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body) || !isSavedProjectDraft(body.project)) {
    return projectApiResponse({ error: "The project data is invalid." }, 400);
  }

  if (body.projectId !== undefined && !isProjectId(body.projectId)) {
    return projectApiResponse({ error: "The project ID is invalid." }, 400);
  }

  const projectId =
    typeof body.projectId === "string" ? body.projectId : crypto.randomUUID();
  const updatedAt = new Date().toISOString();

  try {
    const collection = await getUserProjectsCollection();
    const existing = await collection.findOne(
      { ownerId, id: projectId },
      { projection: { createdAt: 1, progressStatus: 1 } },
    );
    const createdAt = existing?.createdAt ?? updatedAt;
    const draft = normalizeProjectDraft({
      ...body.project,
      progressStatus:
        body.project.progressStatus ?? existing?.progressStatus ?? "pending",
    });

    await collection.updateOne(
      { ownerId, id: projectId },
      {
        $set: { ...draft, updatedAt },
        $setOnInsert: { ownerId, id: projectId, createdAt },
      },
      { upsert: true },
    );

    const project: SavedProject = {
      ...draft,
      id: projectId,
      createdAt,
      updatedAt,
    };
    return projectApiResponse(
      { project },
      existing ? 200 : 201,
    );
  } catch (error) {
    console.error("Could not save a project for the signed-in user.", error);
    return projectApiResponse(
      { error: "Your project could not be saved to your account." },
      500,
    );
  }
}
