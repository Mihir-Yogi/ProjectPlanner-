import {
  getAuthenticatedUserId,
  projectApiResponse,
  requireSameOrigin,
} from "@/lib/project-api-utils";
import { getUserShowcaseCollection } from "@/lib/server-showcase";
import { isProjectId } from "@/lib/project-schema";

type ShowcaseProjectRouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function DELETE(
  request: Request,
  { params }: ShowcaseProjectRouteContext,
) {
  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  const ownerId = await getAuthenticatedUserId();
  if (!ownerId) {
    return projectApiResponse(
      { error: "Sign in to remove showcase projects from your account." },
      401,
    );
  }

  const { projectId } = await params;
  if (!isProjectId(projectId)) {
    return projectApiResponse(
      { error: "The showcase project ID is invalid." },
      400,
    );
  }

  try {
    const collection = await getUserShowcaseCollection();
    const result = await collection.deleteOne({ ownerId, id: projectId });

    if (result.deletedCount === 0) {
      return projectApiResponse({ error: "Showcase project not found." }, 404);
    }

    return projectApiResponse({ deleted: true });
  } catch (error) {
    console.error("Could not remove a showcase project from the user's account.", error);
    return projectApiResponse(
      { error: "Your showcase project could not be removed from your account." },
      500,
    );
  }
}
