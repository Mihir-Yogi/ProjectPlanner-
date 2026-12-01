import "server-only";

import { ObjectId, type Collection, type WithId } from "mongodb";
import { getProjectPlannerDatabase } from "./mongodb";

type AdminAuditStatus = "attempted" | "succeeded" | "failed";

type AdminAuditAction =
  | "list_users"
  | "view_user_projects"
  | "ban_user"
  | "unban_user"
  | "update_site_settings"
  | "list_admins"
  | "grant_admin"
  | "revoke_admin"
  | "request_ai_credits"
  | "list_ai_credit_requests"
  | "grant_ai_credits"
  | "deny_ai_credit_request"
  | "use_ai_credit";

type AdminAuditDetails = Record<string, string | number | boolean | null>;

type AdminAuditDocument = {
  actorId: string;
  action: AdminAuditAction;
  targetId: string | null;
  details?: AdminAuditDetails;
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
  details?: AdminAuditDetails,
): Promise<void> {
  const collection = await getAuditCollection();
  await collection.insertOne({
    actorId,
    action,
    targetId,
    ...(details ? { details } : {}),
    createdAt: new Date(),
    status: "succeeded",
  });
}

export async function startAdminAction(
  actorId: string,
  action: AdminAuditAction,
  targetId: string,
  details?: AdminAuditDetails,
): Promise<string> {
  const collection = await getAuditCollection();
  const result = await collection.insertOne({
    actorId,
    action,
    targetId,
    ...(details ? { details } : {}),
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
    .limit(100)
    .toArray();

  return records.map((record: WithId<AdminAuditDocument>) => ({
    id: record._id.toString(),
    actorId: record.actorId,
    action: record.action,
    targetId: record.targetId,
    details: record.details ?? null,
    createdAt: record.createdAt.toISOString(),
    status: record.status ?? "succeeded",
  }));
}
