import { clerkClient } from "@clerk/nextjs/server";
import { isAdminUserId, getRootAdminUserIds } from "@/lib/admin-access";
import { requireAdminApi, requireSameOrigin } from "@/lib/admin-api-utils";
import {
  finishAdminAction,
  startAdminAction,
} from "@/lib/admin-audit";
import {
  isRecord,
  projectApiResponse,
  readJsonBody,
} from "@/lib/project-api-utils";

type UserRouteContext = {
  params: Promise<{ userId: string }>;
};

export async function PATCH(request: Request, { params }: UserRouteContext) {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  const { userId } = await params;
  if (!/^user_[A-Za-z0-9]+$/.test(userId)) {
    return projectApiResponse({ error: "The user ID is invalid." }, 400);
  }

  if (getRootAdminUserIds().has(userId)) {
    return projectApiResponse(
      { error: "Root admin accounts cannot be suspended from this page." },
      400,
    );
  }
  try {
    if (await isAdminUserId(userId)) {
      return projectApiResponse(
        { error: "Admin accounts cannot be suspended from this page." },
        400,
      );
    }
  } catch (error) {
    console.error("Could not verify the selected user's admin role.", error);
    return projectApiResponse(
      { error: "The account action is unavailable because its role could not be verified." },
      503,
    );
  }

  const body = await readJsonBody(request);
  if (!isRecord(body) || (body.action !== "ban" && body.action !== "unban")) {
    return projectApiResponse({ error: "The account action is invalid." }, 400);
  }

  let actionId: string;
  try {
    actionId = await startAdminAction(
      access.userId,
      body.action === "ban" ? "ban_user" : "unban_user",
      userId,
    );
  } catch (error) {
    console.error("Could not record the admin account action.", error);
    return projectApiResponse(
      { error: "The account action is unavailable because audit logging failed." },
      503,
    );
  }

  try {
    const client = await clerkClient();
    if (body.action === "ban") {
      await client.users.banUser(userId);
    } else {
      await client.users.unbanUser(userId);
    }
  } catch (error) {
    try {
      await finishAdminAction(actionId, "failed");
    } catch (auditError) {
      console.error("Could not update the failed admin audit event.", auditError);
    }
    console.error(`Could not ${body.action} the user account.`, error);
    return projectApiResponse(
      { error: "The account status could not be changed." },
      500,
    );
  }

  try {
    await finishAdminAction(actionId, "succeeded");
  } catch (error) {
    console.error(
      "The account status changed, but its audit event could not be completed.",
      error,
    );
    return projectApiResponse(
      {
        error:
          "The account status changed, but audit logging could not be completed. Refresh the user list to confirm the status.",
      },
      503,
    );
  }

  return projectApiResponse({ success: true });
}
