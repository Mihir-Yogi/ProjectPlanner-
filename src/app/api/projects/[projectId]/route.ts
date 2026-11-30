import {
  getAuthenticatedUserId,
  projectApiResponse,
} from "@/lib/project-api-utils";
import { getUserProjectsCollection, toSavedProject } from "@/lib/server-projects";
import { isProjectId } from "@/lib/project-schema";

type ProjectRouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(
  _request: Request,
  { params }: ProjectRouteContext,
) {
  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse(
      { error: "Sign in to access synced projects." },
      401,
    );
  }

  const { projectId } = await params;
  if (!isProjectId(projectId)) {
    return projectApiResponse({ error: "The project ID is invalid." }, 400);
  }

  try {
    const collection = await getUserProjectsCollection();
    const project = await collection.findOne({ ownerId, id: projectId });

    if (!project) {
      return projectApiResponse({ error: "Project not found." }, 404);
    }

    return projectApiResponse({ project: toSavedProject(project) });
  } catch (error) {
    console.error("Could not load a project for the signed-in user.", error);
    return projectApiResponse(
      { error: "Your project could not be loaded." },
      500,
    );
  }
}
