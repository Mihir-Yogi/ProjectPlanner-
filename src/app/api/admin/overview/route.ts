import { clerkClient } from "@clerk/nextjs/server";
import { requireAdminApi } from "@/lib/admin-api-utils";
import { recordAdminAction } from "@/lib/admin-audit";
import { projectApiResponse } from "@/lib/project-api-utils";
import { getUserProjectsCollection } from "@/lib/server-projects";
import { getSiteSettings } from "@/lib/site-settings";

export async function GET() {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  try {
    const client = await clerkClient();
    const [{ totalCount }, collection, settings] = await Promise.all([
      client.users.getUserList({ limit: 1, offset: 0 }),
      getUserProjectsCollection(),
      getSiteSettings(),
    ]);
    const projectCount = await collection.countDocuments({});

    await recordAdminAction(access.userId, "list_users");

    return projectApiResponse({
      userCount: totalCount,
      projectCount,
      settings,
    });
  } catch (error) {
    console.error("Could not load the admin overview.", error);
    return projectApiResponse(
      { error: "The admin overview could not be loaded." },
      500,
    );
  }
}
