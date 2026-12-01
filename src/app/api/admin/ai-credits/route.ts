import { requireAdminApi } from "@/lib/admin-api-utils";
import { listRecentAiCreditRequests } from "@/lib/ai-credits";
import { recordAdminAction } from "@/lib/admin-audit";
import { projectApiResponse } from "@/lib/project-api-utils";

export async function GET() {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  try {
    const requests = await listRecentAiCreditRequests();
    await recordAdminAction(access.userId, "list_ai_credit_requests");
    return projectApiResponse({ requests });
  } catch (error) {
    console.error("Could not load AI credit requests for admin review.", error);
    return projectApiResponse(
      { error: "AI credit requests could not be loaded." },
      500,
    );
  }
}
