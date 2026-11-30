import "server-only";

import { auth } from "@clerk/nextjs/server";
import { projectApiResponse } from "@/lib/project-api-utils";

export function getAdminUserIds(): Set<string> {
  const configuredIds = process.env.ADMIN_USER_IDS?.split(",") ?? [];
  const userIds = new Set(
    configuredIds
      .map((userId) => userId.trim())
      .filter((userId) => /^user_[A-Za-z0-9]+$/.test(userId)),
  );

  if (configuredIds.some((userId) => userId.trim() && !/^user_[A-Za-z0-9]+$/.test(userId.trim()))) {
    console.error("ADMIN_USER_IDS contains an invalid Clerk user ID.");
  }

  return userIds;
}

export async function authorizeAdminApi():
  Promise<{ userId: string } | { response: Response }> {
  const { userId } = await auth();
  if (!userId) {
    return {
      response: projectApiResponse({ error: "Sign in to access the admin page." }, 401),
    };
  }

  const adminUserIds = getAdminUserIds();
  if (adminUserIds.size === 0) {
    return {
      response: projectApiResponse(
        { error: "Admin access is not configured on this server." },
        503,
      ),
    };
  }

  if (!adminUserIds.has(userId)) {
    return {
      response: projectApiResponse({ error: "Not found." }, 404),
    };
  }

  return { userId };
}

export function isAdminUserId(userId: string | null): boolean {
  return userId !== null && getAdminUserIds().has(userId);
}
