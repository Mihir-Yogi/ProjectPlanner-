import "server-only";

import { auth } from "@clerk/nextjs/server";
import type { Collection } from "mongodb";
import { getProjectPlannerDatabase } from "@/lib/mongodb";
import { projectApiResponse } from "@/lib/project-api-utils";

type AssignedAdmin = {
  userId: string;
  assignedBy: string;
  assignedAt: string;
};

let adminIndexPromise: Promise<string> | undefined;

export function getRootAdminUserIds(): Set<string> {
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

export function isRootAdminUserId(userId: string | null): boolean {
  return userId !== null && getRootAdminUserIds().has(userId);
}

function getAssignedAdminsCollection(): Promise<Collection<AssignedAdmin>> {
  return getProjectPlannerDatabase().then(async (database) => {
    const collection = database.collection<AssignedAdmin>("adminUsers");
    if (!adminIndexPromise) {
      adminIndexPromise = collection.createIndex(
        { userId: 1 },
        { unique: true },
      );
    }

    try {
      await adminIndexPromise;
    } catch (error) {
      adminIndexPromise = undefined;
      throw error;
    }

    return collection;
  });
}

export async function getAllAdminUserIds(): Promise<Set<string>> {
  const userIds = getRootAdminUserIds();
  const collection = await getAssignedAdminsCollection();
  const assignedAdmins = await collection
    .find({}, { projection: { userId: 1 } })
    .toArray();
  for (const admin of assignedAdmins) {
    userIds.add(admin.userId);
  }
  return userIds;
}

export async function isAdminUserId(userId: string | null): Promise<boolean> {
  if (!userId) {
    return false;
  }
  if (getRootAdminUserIds().has(userId)) {
    return true;
  }

  const collection = await getAssignedAdminsCollection();
  return (await collection.findOne({ userId }, { projection: { _id: 1 } })) !== null;
}

export async function requireRootAdminApi():
  Promise<{ userId: string } | { response: Response }> {
  const { userId } = await auth();
  if (!userId) {
    return {
      response: projectApiResponse({ error: "Sign in to access admin controls." }, 401),
    };
  }

  const rootAdminUserIds = getRootAdminUserIds();
  if (rootAdminUserIds.size === 0) {
    return {
      response: projectApiResponse(
        { error: "Root admin access is not configured on this server." },
        503,
      ),
    };
  }
  if (!rootAdminUserIds.has(userId)) {
    return {
      response: projectApiResponse({ error: "Not found." }, 404),
    };
  }

  return { userId };
}

export async function authorizeAdminApi():
  Promise<{ userId: string } | { response: Response }> {
  const { userId } = await auth();
  if (!userId) {
    return {
      response: projectApiResponse({ error: "Sign in to access the admin page." }, 401),
    };
  }

  if (getRootAdminUserIds().size === 0) {
    return {
      response: projectApiResponse(
        { error: "Admin access is not configured on this server." },
        503,
      ),
    };
  }

  try {
    if (!(await isAdminUserId(userId))) {
      return {
        response: projectApiResponse({ error: "Not found." }, 404),
      };
    }
  } catch (error) {
    console.error("Could not verify admin membership.", error);
    return {
      response: projectApiResponse(
        { error: "Admin access could not be verified." },
        503,
      ),
    };
  }

  return { userId };
}

export { getAssignedAdminsCollection };
