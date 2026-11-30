import { requireAdminApi } from "@/lib/admin-api-utils";
import { getRecentAdminActions } from "@/lib/admin-audit";
import { projectApiResponse } from "@/lib/project-api-utils";

export async function GET() {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  try {
    return projectApiResponse({ actions: await getRecentAdminActions() });
  } catch (error) {
    console.error("Could not load admin audit events.", error);
    return projectApiResponse(
      { error: "Admin activity could not be loaded." },
      500,
    );
  }
}
