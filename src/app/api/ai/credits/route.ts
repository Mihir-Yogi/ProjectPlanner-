import {
  getAuthenticatedUserId,
  projectApiResponse,
  requireSameOrigin,
} from "@/lib/project-api-utils";
import {
  AiCreditRequestAlreadyPendingError,
  createAiCreditRequest,
  getLatestAiCreditRequest,
} from "@/lib/ai-credits";
import { getAiDailyQuotaStatus } from "@/lib/ai-usage";
import { startAdminAction, finishAdminAction } from "@/lib/admin-audit";
import { getSiteSettings } from "@/lib/site-settings";

async function getAccountContext() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return {
      response: projectApiResponse(
        { error: "Sign in to request additional AI credits." },
        401,
      ),
    };
  }

  const settings = await getSiteSettings();
  const limit = settings.signedInAiRequestsPerDay;
  const usage = await getAiDailyQuotaStatus(
    { kind: "account", userId },
    limit,
  );
  return { userId, limit, usage };
}

export async function GET() {
  try {
    const context = await getAccountContext();
    if ("response" in context) {
      return context.response;
    }

    const request = await getLatestAiCreditRequest(context.userId);
    return projectApiResponse({ request, usage: context.usage });
  } catch (error) {
    console.error("Could not load AI credit request status.", error);
    return projectApiResponse(
      { error: "AI credit request status is temporarily unavailable." },
      503,
    );
  }
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  try {
    const context = await getAccountContext();
    if ("response" in context) {
      return context.response;
    }

    if (context.limit <= 0) {
      return projectApiResponse(
        { error: "Additional AI credits are disabled for your account type." },
        403,
      );
    }
    if (context.usage.remaining > 0) {
      return projectApiResponse(
        {
          error: "Use your available AI requests before asking for more.",
          usage: context.usage,
        },
        409,
      );
    }

    const existing = await getLatestAiCreditRequest(context.userId);
    if (existing?.status === "pending") {
      return projectApiResponse(
        {
          error: "You already have an AI credit request waiting for admin review.",
          request: existing,
          usage: context.usage,
        },
        409,
      );
    }

    const auditId = await startAdminAction(
      context.userId,
      "request_ai_credits",
      context.userId,
      { day: new Date().toISOString().slice(0, 10) },
    );
    let creditRequest;
    try {
      creditRequest = await createAiCreditRequest(
        context.userId,
        new Date().toISOString().slice(0, 10),
      );
    } catch (error) {
      try {
        await finishAdminAction(auditId, "failed");
      } catch (auditError) {
        console.error("Could not record the failed AI credit request.", auditError);
      }

      if (error instanceof AiCreditRequestAlreadyPendingError) {
        return projectApiResponse(
          {
            error: "You already have an AI credit request waiting for admin review.",
            request: await getLatestAiCreditRequest(context.userId),
            usage: context.usage,
          },
          409,
        );
      }
      throw error;
    }

    try {
      await finishAdminAction(auditId, "succeeded");
    } catch (error) {
      console.error("AI credit request was saved, but audit logging failed.", error);
      return projectApiResponse(
        {
          error:
            "Your request was saved, but its audit record could not be completed. Refresh to check its status.",
        },
        503,
      );
    }

    return projectApiResponse(
      { request: creditRequest, usage: context.usage },
      201,
    );
  } catch (error) {
    console.error("Could not submit an AI credit request.", error);
    return projectApiResponse(
      { error: "Your AI credit request could not be submitted." },
      503,
    );
  }
}
