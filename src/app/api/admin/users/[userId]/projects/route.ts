import { clerkClient } from "@clerk/nextjs/server";
import { requireAdminApi } from "@/lib/admin-api-utils";
import { recordAdminAction } from "@/lib/admin-audit";
import { projectApiResponse } from "@/lib/project-api-utils";
import { getUserProjectsCollection, toSavedProject } from "@/lib/server-projects";

type UserProjectsRouteContext = {
  params: Promise<{ userId: string }>;
};

export async function GET(
  _request: Request,
  { params }: UserProjectsRouteContext,
) {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  const { userId } = await params;
  if (!/^user_[A-Za-z0-9]+$/.test(userId)) {
    return projectApiResponse({ error: "The user ID is invalid." }, 400);
  }

  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const collection = await getUserProjectsCollection();
    const [documents, totalCount] = await Promise.all([
      collection
        .find({ ownerId: userId })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray(),
      collection.countDocuments({ ownerId: userId }),
    ]);

    await recordAdminAction(access.userId, "view_user_projects", userId);

    return projectApiResponse({
      user: {
        id: user.id,
        name:
          user.fullName ??
          user.username ??
          user.primaryEmailAddress?.emailAddress ??
          "Unnamed account",
        email: user.primaryEmailAddress?.emailAddress ?? "",
      },
      projects: documents.map(toSavedProject),
      totalCount,
      limited: totalCount > documents.length,
    });
  } catch (error) {
    console.error("Could not load the selected user's projects.", error);
    return projectApiResponse(
      { error: "The user's projects could not be loaded." },
      500,
    );
  }
}
