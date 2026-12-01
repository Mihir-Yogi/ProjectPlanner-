import {
  getAssignedAdminsCollection,
  getRootAdminUserIds,
  requireRootAdminApi,
} from "@/lib/admin-access";
import { requireSameOrigin } from "@/lib/admin-api-utils";
import {
  finishAdminAction,
  startAdminAction,
} from "@/lib/admin-audit";
import { projectApiResponse } from "@/lib/project-api-utils";

type AdminRoleRouteContext = {
  params: Promise<{ userId: string }>;
};

export async function DELETE(
  request: Request,
  { params }: AdminRoleRouteContext,
) {
  const access = await requireRootAdminApi();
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
      { error: "Root admin access can only be changed on the server." },
      400,
    );
  }
  if (userId === access.userId) {
    return projectApiResponse(
      { error: "You cannot revoke your own admin access." },
      400,
    );
  }

  let actionId: string;
  try {
    const collection = await getAssignedAdminsCollection();
    if (!(await collection.findOne({ userId }, { projection: { _id: 1 } }))) {
      return projectApiResponse(
        { error: "This account does not have an assigned admin role." },
        404,
      );
    }
    actionId = await startAdminAction(access.userId, "revoke_admin", userId);
    const result = await collection.deleteOne({ userId });
    if (result.deletedCount !== 1) {
      await finishAdminAction(actionId, "failed");
      return projectApiResponse(
        { error: "The admin role changed before it could be revoked. Refresh and retry." },
        409,
      );
    }
  } catch (error) {
    console.error("Could not revoke admin access.", error);
    return projectApiResponse(
      { error: "Admin access could not be revoked." },
      500,
    );
  }

  try {
    await finishAdminAction(actionId, "succeeded");
  } catch (error) {
    console.error("Admin access was revoked, but audit logging failed.", error);
    return projectApiResponse(
      {
        error:
          "Admin access was revoked, but audit logging could not be completed. Refresh the role list to confirm.",
      },
      503,
    );
  }

  return projectApiResponse({ success: true });
}
