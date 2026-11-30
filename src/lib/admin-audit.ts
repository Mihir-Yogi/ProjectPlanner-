import "server-only";

import { ObjectId, type Collection, type WithId } from "mongodb";
import { getProjectPlannerDatabase } from "./mongodb";

type AdminAuditStatus = "attempted" | "succeeded" | "failed";

type AdminAuditAction =
  | "list_users"
  | "view_user_projects"
  | "ban_user"
  | "unban_user"
  | "update_site_settings";

type AdminAuditDocument = {
  actorId: string;
  action: AdminAuditAction;
  targetId: string | null;
  createdAt: Date;
  status: AdminAuditStatus;
};

function getAuditCollection(): Promise<Collection<AdminAuditDocument>> {
  return getProjectPlannerDatabase().then((database) =>
    database.collection<AdminAuditDocument>("adminAuditLogs"),
  );
}

export async function recordAdminAction(
  actorId: string,
  action: AdminAuditAction,
  targetId: string | null = null,
): Promise<void> {
  const collection = await getAuditCollection();
  await collection.insertOne({
    actorId,
    action,
    targetId,
    createdAt: new Date(),
    status: "succeeded",
  });
}

export async function startAdminAction(
  actorId: string,
  action: AdminAuditAction,
  targetId: string,
): Promise<string> {
  const collection = await getAuditCollection();
  const result = await collection.insertOne({
    actorId,
    action,
    targetId,
    createdAt: new Date(),
    status: "attempted",
  });
  return result.insertedId.toString();
}

export async function finishAdminAction(
  actionId: string,
  status: Exclude<AdminAuditStatus, "attempted">,
): Promise<void> {
  const collection = await getAuditCollection();
  const result = await collection.updateOne(
    { _id: new ObjectId(actionId) },
    { $set: { status } },
  );
  if (result.matchedCount !== 1) {
    throw new Error("The admin audit event could not be updated.");
  }
}

export async function getRecentAdminActions() {
  const collection = await getAuditCollection();
  const records = await collection
    .find({})
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();

  return records.map((record: WithId<AdminAuditDocument>) => ({
    id: record._id.toString(),
    actorId: record.actorId,
    action: record.action,
    targetId: record.targetId,
    createdAt: record.createdAt.toISOString(),
    status: record.status ?? "succeeded",
  }));
}
