import { clerkClient } from "@clerk/nextjs/server";
import { getAllAdminUserIds } from "@/lib/admin-access";
import { requireAdminApi } from "@/lib/admin-api-utils";
import { recordAdminAction } from "@/lib/admin-audit";
import { projectApiResponse } from "@/lib/project-api-utils";

const PAGE_SIZE = 20;
const MAX_OFFSET = 100_000;

export async function GET(request: Request) {
  const access = await requireAdminApi();
  if ("response" in access) {
    return access.response;
  }

  const rawOffset = new URL(request.url).searchParams.get("offset") ?? "0";
  if (!/^\d+$/.test(rawOffset) || Number(rawOffset) > MAX_OFFSET) {
    return projectApiResponse({ error: "The user page is invalid." }, 400);
  }

  try {
    const client = await clerkClient();
    const { data, totalCount } = await client.users.getUserList({
      limit: PAGE_SIZE,
      offset: Number(rawOffset),
    });
    const adminUserIds = await getAllAdminUserIds();

    await recordAdminAction(access.userId, "list_users");

    return projectApiResponse({
      users: data.map((user) => ({
        id: user.id,
        name:
          user.fullName ??
          user.username ??
          user.primaryEmailAddress?.emailAddress ??
          "Unnamed account",
        email: user.primaryEmailAddress?.emailAddress ?? "",
        banned: user.banned,
        isAdmin: adminUserIds.has(user.id),
        createdAt: new Date(user.createdAt).toISOString(),
      })),
      totalCount,
      offset: Number(rawOffset),
      pageSize: PAGE_SIZE,
    });
  } catch (error) {
    console.error("Could not load admin user accounts.", error);
    return projectApiResponse(
      { error: "User accounts could not be loaded." },
      500,
    );
  }
}
