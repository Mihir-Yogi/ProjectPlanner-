import { requireAdminApi, requireSameOrigin } from "@/lib/admin-api-utils";
import {
  addAiDailyCredits,
  AiCreditGrantConflictError,
  getAiCreditGrantForRequest,
  getAiCreditRequestById,
  resolveAiCreditRequest,
} from "@/lib/ai-credits";
import {
  finishAdminAction,
  startAdminAction,
} from "@/lib/admin-audit";
import {
  isRecord,
  projectApiResponse,
  readJsonBody,
} from "@/lib/project-api-utils";

type RequestContext = {
  params: Promise<{ requestId: string }>;
};

function isValidAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 50
  );
}

class AiCreditRequestConflictError extends Error {
  constructor(message = "The AI credit request was resolved by another admin.") {
    super(message);
    this.name = "AiCreditRequestConflictError";
  }
}

export async function PATCH(request: Request, { params }: RequestContext) {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  const { requestId } = await params;
  const body = await readJsonBody(request);
  const grantAmount =
    isRecord(body) && body.action === "grant" && isValidAmount(body.amount)
      ? body.amount
      : undefined;
  if (
    !/^[a-f\d]{24}$/i.test(requestId) ||
    !isRecord(body) ||
    (body.action !== "grant" && body.action !== "deny") ||
    (body.action === "grant" && grantAmount === undefined) ||
    (body.reason !== undefined &&
      (typeof body.reason !== "string" || body.reason.trim().length > 300))
  ) {
    return projectApiResponse(
      {
        error:
          "Provide a valid request decision, a grant amount from 1 to 50, and an optional reason up to 300 characters.",
      },
      400,
    );
  }

  const currentRequest = await getAiCreditRequestById(requestId);
  if (!currentRequest) {
    return projectApiResponse({ error: "The AI credit request was not found." }, 404);
  }
  if (currentRequest.status !== "pending") {
    return projectApiResponse(
      { error: "This AI credit request has already been resolved." },
      409,
    );
  }

  const action = body.action === "grant" ? "grant_ai_credits" : "deny_ai_credit_request";
  let auditId: string;
  try {
    auditId = await startAdminAction(access.userId, action, currentRequest.userId, {
      requestId,
      requestedDay: currentRequest.day,
      ...(grantAmount !== undefined
        ? {
            amount: grantAmount,
            grantDay: new Date().toISOString().slice(0, 10),
          }
        : {}),
      ...(typeof body.reason === "string" && body.reason.trim()
        ? { reason: body.reason.trim() }
        : {}),
    });
  } catch (error) {
    console.error("Could not start the AI credit decision audit.", error);
    return projectApiResponse(
      { error: "The decision cannot be completed because audit logging failed." },
      503,
    );
  }

  try {
    if (body.action === "grant") {
      const amount = grantAmount;
      if (amount === undefined) {
        throw new Error("A valid credit amount was not provided.");
      }
      const existingGrant = await getAiCreditGrantForRequest(requestId);
      const grantedDay =
        existingGrant?.day ?? new Date().toISOString().slice(0, 10);
      if (existingGrant && existingGrant.amount !== amount) {
        throw new AiCreditGrantConflictError();
      }

      await addAiDailyCredits(
        requestId,
        currentRequest.userId,
        grantedDay,
        amount,
      );
      const updated = await resolveAiCreditRequest(
        requestId,
        "approved",
        access.userId,
        amount,
        grantedDay,
        typeof body.reason === "string" ? body.reason.trim() : undefined,
      );
      if (!updated) {
        const latest = await getAiCreditRequestById(requestId);
        if (
          latest?.status !== "approved" ||
          latest.grantAmount !== amount ||
          latest.grantedDay !== grantedDay
        ) {
          throw new AiCreditRequestConflictError(
            "The request was resolved by another admin. Refresh the list.",
          );
        }
      }
    } else {
      const updated = await resolveAiCreditRequest(
        requestId,
        "denied",
        access.userId,
        undefined,
        undefined,
        typeof body.reason === "string" ? body.reason.trim() : undefined,
      );
      if (!updated) {
        throw new AiCreditRequestConflictError(
          "The request was resolved by another admin. Refresh the list.",
        );
      }
    }

    await finishAdminAction(auditId, "succeeded");
  } catch (error) {
    try {
      await finishAdminAction(auditId, "failed");
    } catch (auditError) {
      console.error("Could not update the AI credit decision audit.", auditError);
    }

    if (error instanceof AiCreditGrantConflictError) {
      return projectApiResponse(
        { error: "This request already has a different credit grant recorded." },
        409,
      );
    }
    if (error instanceof AiCreditRequestConflictError) {
      return projectApiResponse({ error: error.message }, 409);
    }
    console.error("Could not resolve the AI credit request.", error);
    return projectApiResponse(
      { error: "The AI credit request could not be resolved." },
      500,
    );
  }

  return projectApiResponse({ success: true });
}
