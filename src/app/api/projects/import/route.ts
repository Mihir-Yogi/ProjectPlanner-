import {
  getAuthenticatedUserId,
  isRecord,
  projectApiResponse,
  readJsonBody,
} from "@/lib/project-api-utils";
import { getUserProjectsCollection } from "@/lib/server-projects";
import {
  isSavedProject,
  normalizeSavedProject,
} from "@/lib/project-schema";

const MAX_IMPORT_BATCH_SIZE = 20;

export async function POST(request: Request) {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse(
      { error: "Sign in to import guest projects." },
      401,
    );
  }

  const body = await readJsonBody(request);
  if (
    !isRecord(body) ||
    !Array.isArray(body.projects) ||
    body.projects.length === 0 ||
    body.projects.length > MAX_IMPORT_BATCH_SIZE ||
    !body.projects.every(isSavedProject)
  ) {
    return projectApiResponse(
      { error: "The guest project import data is invalid." },
      400,
    );
  }

  const projects = body.projects.map(normalizeSavedProject);
  if (new Set(projects.map((project) => project.id)).size !== projects.length) {
    return projectApiResponse(
      { error: "The import contains duplicate project IDs." },
      400,
    );
  }

  try {
    const collection = await getUserProjectsCollection();
    const result = await collection.bulkWrite(
      projects.map((project) => ({
        updateOne: {
          filter: { ownerId, id: project.id },
          update: {
            $setOnInsert: { ...project, ownerId },
          },
          upsert: true,
        },
      })),
      { ordered: true },
    );

    const importedCount = result.upsertedCount;
    return projectApiResponse({
      importedCount,
      alreadyPresentCount: projects.length - importedCount,
    });
  } catch (error) {
    console.error("Could not import guest projects for the signed-in user.", error);
    return projectApiResponse(
      { error: "Guest projects could not be imported. You can safely retry." },
      500,
    );
  }
}
