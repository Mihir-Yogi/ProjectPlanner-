import "server-only";

import { ObjectId, type Collection, type WithId } from "mongodb";
import { getProjectPlannerDatabase } from "./mongodb";

export type AiCreditRequestStatus = "pending" | "approved" | "denied";

export type AiCreditRequestDocument = {
  userId: string;
  day: string;
  status: AiCreditRequestStatus;
  createdAt: Date;
  resolvedAt?: Date;
  resolvedBy?: string;
  grantAmount?: number;
  grantedDay?: string;
  adminNote?: string;
};

type AiCreditGrantDocument = {
  _id: string;
  userId: string;
  day: string;
  amount: number;
  expiresAt: Date;
  createdAt: Date;
};

let requestIndexesPromise: Promise<void> | undefined;
let grantIndexesPromise: Promise<void> | undefined;

async function getRequestsCollection(): Promise<
  Collection<AiCreditRequestDocument>
> {
  const database = await getProjectPlannerDatabase();
  const collection = database.collection<AiCreditRequestDocument>(
    "aiCreditRequests",
  );

  if (!requestIndexesPromise) {
    requestIndexesPromise = Promise.all([
      collection.createIndex(
        { userId: 1 },
        {
          unique: true,
          partialFilterExpression: { status: "pending" },
        },
      ),
      collection.createIndex({ createdAt: -1 }),
    ]).then(() => undefined);
  }

  try {
    await requestIndexesPromise;
  } catch (error) {
    requestIndexesPromise = undefined;
    throw error;
  }

  return collection;
}

async function getGrantCollection(): Promise<Collection<AiCreditGrantDocument>> {
  const database = await getProjectPlannerDatabase();
  const collection = database.collection<AiCreditGrantDocument>("aiCreditGrants");

  if (!grantIndexesPromise) {
    grantIndexesPromise = Promise.all([
      collection.createIndex({ userId: 1, day: 1, expiresAt: 1 }),
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).then(() => undefined);
  }

  try {
    await grantIndexesPromise;
  } catch (error) {
    grantIndexesPromise = undefined;
    throw error;
  }

  return collection;
}

export class AiCreditRequestAlreadyPendingError extends Error {
  constructor() {
    super("An AI credit request is already pending for this account.");
    this.name = "AiCreditRequestAlreadyPendingError";
  }
}

export class AiCreditGrantConflictError extends Error {
  constructor() {
    super("This credit request has already been granted with a different amount.");
    this.name = "AiCreditGrantConflictError";
  }
}

export async function createAiCreditRequest(
  userId: string,
  day: string,
  now = new Date(),
) {
  const collection = await getRequestsCollection();
  try {
    const result = await collection.insertOne({
      userId,
      day,
      status: "pending",
      createdAt: now,
    });
    return {
      id: result.insertedId.toString(),
      userId,
      day,
      status: "pending" as const,
      createdAt: now.toISOString(),
    };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AiCreditRequestAlreadyPendingError();
    }
    throw error;
  }
}

export async function getLatestAiCreditRequest(userId: string) {
  const collection = await getRequestsCollection();
  const request = await collection
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(1)
    .next();
  return request ? serializeRequest(request) : null;
}

export async function getAiCreditRequestById(requestId: string) {
  if (!ObjectId.isValid(requestId)) {
    return null;
  }
  const collection = await getRequestsCollection();
  const request = await collection.findOne({ _id: new ObjectId(requestId) });
  return request ? serializeRequest(request) : null;
}

export async function listRecentAiCreditRequests(limit = 100) {
  const collection = await getRequestsCollection();
  const requests = await collection
    .find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return requests.map(serializeRequest);
}

export async function addAiDailyCredits(
  requestId: string,
  userId: string,
  day: string,
  amount: number,
  now = new Date(),
) {
  if (!ObjectId.isValid(requestId)) {
    throw new Error("The AI credit request ID is invalid.");
  }

  const collection = await getGrantCollection();
  const expiresAt = new Date(`${day}T00:00:00.000Z`);
  expiresAt.setUTCDate(expiresAt.getUTCDate() + 1);
  const grant: AiCreditGrantDocument = {
    _id: requestId,
    userId,
    day,
    amount,
    expiresAt,
    createdAt: now,
  };

  try {
    await collection.insertOne(grant);
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    const existing = await collection.findOne({ _id: requestId });
    if (
      existing?.userId !== userId ||
      existing.day !== day ||
      existing.amount !== amount
    ) {
      throw new AiCreditGrantConflictError();
    }
  }
}

export async function getAiCreditGrantForRequest(requestId: string) {
  if (!ObjectId.isValid(requestId)) {
    return null;
  }
  const collection = await getGrantCollection();
  const grant = await collection.findOne(
    { _id: requestId },
    { projection: { userId: 1, day: 1, amount: 1 } },
  );
  return grant
    ? { userId: grant.userId, day: grant.day, amount: grant.amount }
    : null;
}

export async function getAiDailyCreditTotal(
  userId: string,
  day: string,
  now = new Date(),
) {
  const collection = await getGrantCollection();
  const result = await collection
    .aggregate<{ total: number }>([
      { $match: { userId, day, expiresAt: { $gt: now } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])
    .next();
  return result?.total ?? 0;
}

export async function resolveAiCreditRequest(
  requestId: string,
  status: Exclude<AiCreditRequestStatus, "pending">,
  resolvedBy: string,
  grantAmount?: number,
  grantedDay?: string,
  adminNote?: string,
  now = new Date(),
) {
  if (!ObjectId.isValid(requestId)) {
    return false;
  }

  const collection = await getRequestsCollection();
  const result = await collection.updateOne(
    { _id: new ObjectId(requestId), status: "pending" },
    {
      $set: {
        status,
        resolvedAt: now,
        resolvedBy,
        ...(grantAmount !== undefined ? { grantAmount } : {}),
        ...(grantedDay ? { grantedDay } : {}),
        ...(adminNote ? { adminNote } : {}),
      },
    },
  );
  return result.modifiedCount === 1;
}

function serializeRequest(request: WithId<AiCreditRequestDocument>) {
  return {
    id: request._id.toString(),
    userId: request.userId,
    day: request.day,
    status: request.status,
    createdAt: request.createdAt.toISOString(),
    resolvedAt: request.resolvedAt?.toISOString() ?? null,
    resolvedBy: request.resolvedBy ?? null,
    grantAmount: request.grantAmount ?? null,
    grantedDay: request.grantedDay ?? null,
    adminNote: request.adminNote ?? null,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
