import { clerkClient } from "@clerk/nextjs/server";
import {
  getAssignedAdminsCollection,
  getRootAdminUserIds,
  requireRootAdminApi,
} from "@/lib/admin-access";
import { requireSameOrigin } from "@/lib/admin-api-utils";
import {
  finishAdminAction,
  recordAdminAction,
  startAdminAction,
} from "@/lib/admin-audit";
import {
  isRecord,
  projectApiResponse,
  readJsonBody,
} from "@/lib/project-api-utils";

const MAX_ASSIGNED_ADMINS = 200;

export async function GET() {
  const access = await requireRootAdminApi();
  if ("response" in access) {
    return access.response;
  }

  try {
    const rootAdminIds = getRootAdminUserIds();
    const collection = await getAssignedAdminsCollection();
    const [assignedAdmins, assignedCount] = await Promise.all([
      collection
        .find({})
        .sort({ assignedAt: 1 })
        .limit(MAX_ASSIGNED_ADMINS)
        .toArray(),
      collection.countDocuments({}),
    ]);

    await recordAdminAction(access.userId, "list_admins");

    return projectApiResponse({
      admins: [
        ...[...rootAdminIds].map((userId) => ({
          userId,
          isRoot: true,
          assignedBy: null,
          assignedAt: null,
        })),
        ...assignedAdmins
          .filter((admin) => !rootAdminIds.has(admin.userId))
          .map((admin) => ({
            userId: admin.userId,
            isRoot: false,
            assignedBy: admin.assignedBy,
            assignedAt: admin.assignedAt,
          })),
      ],
      assignedCount,
      limited: assignedCount > MAX_ASSIGNED_ADMINS,
    });
  } catch (error) {
    console.error("Could not load admin role assignments.", error);
    return projectApiResponse(
      { error: "Admin role assignments could not be loaded." },
      500,
    );
  }
}

export async function POST(request: Request) {
  const access = await requireRootAdminApi();
  if ("response" in access) {
    return access.response;
  }

  const originError = requireSameOrigin(request);
  if (originError) {
    return originError;
  }

  const body = await readJsonBody(request);
  if (
    !isRecord(body) ||
    typeof body.userId !== "string" ||
    !/^user_[A-Za-z0-9]+$/.test(body.userId)
  ) {
    return projectApiResponse({ error: "A valid Clerk user ID is required." }, 400);
  }

  const userId = body.userId;
  const rootAdminIds = getRootAdminUserIds();
  if (rootAdminIds.has(userId)) {
    return projectApiResponse(
      { error: "This account is already a protected root admin." },
      409,
    );
  }

  let actionId: string;
  try {
    const collection = await getAssignedAdminsCollection();
    if (await collection.findOne({ userId }, { projection: { _id: 1 } })) {
      return projectApiResponse(
        { error: "This account already has admin access." },
        409,
      );
    }
    if ((await collection.countDocuments({})) >= MAX_ASSIGNED_ADMINS) {
      return projectApiResponse(
        { error: "The maximum number of additional admin roles has been reached." },
        409,
      );
    }

    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    if (user.banned || user.deprovisioned) {
      return projectApiResponse(
        { error: "Suspended accounts cannot be granted admin access." },
        400,
      );
    }

    actionId = await startAdminAction(access.userId, "grant_admin", userId);
    await collection.insertOne({
      userId,
      assignedBy: access.userId,
      assignedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Could not grant admin access.", error);
    return projectApiResponse(
      { error: "Admin access could not be granted." },
      500,
    );
  }

  try {
    await finishAdminAction(actionId, "succeeded");
  } catch (error) {
    console.error("Admin access was granted, but audit logging failed.", error);
    return projectApiResponse(
      {
        error:
          "Admin access was granted, but audit logging could not be completed. Refresh the role list to confirm.",
      },
      503,
    );
  }

  return projectApiResponse({ success: true });
}
