import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { Collection } from "mongodb";
import { getAiDailyCreditTotal } from "./ai-credits";
import { recordAdminAction } from "./admin-audit";
import { getProjectPlannerDatabase } from "./mongodb";

type AiUsageDocument = {
  _id: string;
  kind: "guest" | "account";
  day: string;
  count: number;
  expiresAt: Date;
};

type AiUsageIdentity =
  | { kind: "account"; userId: string }
  | { kind: "guest"; request: Request };

type AiUsageResult = {
  allowed: boolean;
  remaining: number;
  limit: number;
  baseLimit: number;
  grantedCredits: number;
  extraRemaining: number;
  resetsAt: string;
  kind: AiUsageDocument["kind"];
};

type AiUsagePeriod = {
  day: string;
  resetsAt: Date;
  expiresAt: Date;
};

let indexPromise: Promise<void> | undefined;

async function getUsageCollection(): Promise<Collection<AiUsageDocument>> {
  const database = await getProjectPlannerDatabase();
  const collection = database.collection<AiUsageDocument>("aiUsage");

  if (!indexPromise) {
    indexPromise = collection
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
      .then(() => undefined);
  }

  try {
    await indexPromise;
  } catch (error) {
    indexPromise = undefined;
    throw error;
  }

  return collection;
}

function getGuestAddress(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && isIP(realIp)) {
    return realIp;
  }

  return "unknown";
}

function getUsagePeriod(now: Date): AiUsagePeriod {
  const day = now.toISOString().slice(0, 10);
  const resetsAt = new Date(`${day}T00:00:00.000Z`);
  resetsAt.setUTCDate(resetsAt.getUTCDate() + 1);
  return {
    day,
    resetsAt,
    expiresAt: new Date(resetsAt.getTime() + 45 * 24 * 60 * 60 * 1000),
  };
}

function getUsageId(identity: AiUsageIdentity, day: string) {
  const secret = process.env.CLERK_SECRET_KEY?.trim();
  if (!secret) {
    throw new Error("CLERK_SECRET_KEY is required to secure AI usage limits.");
  }

  const subject =
    identity.kind === "account"
      ? `account:${identity.userId}`
      : `guest:${getGuestAddress(identity.request)}`;
  const identityHash = createHmac("sha256", secret)
    .update(subject)
    .digest("hex");
  return `${day}:${identity.kind}:${identityHash}`;
}

function makeUsageResult(
  identity: AiUsageIdentity,
  period: AiUsagePeriod,
  baseLimit: number,
  grantedCredits: number,
  count: number,
  allowed: boolean,
): AiUsageResult {
  const limit = baseLimit + grantedCredits;
  const extraUsed = Math.max(0, count - baseLimit);
  return {
    allowed,
    remaining: Math.max(0, limit - count),
    limit,
    baseLimit,
    grantedCredits,
    extraRemaining: Math.max(0, grantedCredits - extraUsed),
    resetsAt: period.resetsAt.toISOString(),
    kind: identity.kind,
  };
}

export async function getAiDailyQuotaStatus(
  identity: AiUsageIdentity,
  limit: number,
  now = new Date(),
): Promise<AiUsageResult> {
  const period = getUsagePeriod(now);
  if (limit <= 0) {
    return makeUsageResult(identity, period, 0, 0, 0, false);
  }

  const id = getUsageId(identity, period.day);
  const collection = await getUsageCollection();
  const [usage, grantedCredits] = await Promise.all([
    collection.findOne({ _id: id }, { projection: { count: 1 } }),
    identity.kind === "account"
      ? getAiDailyCreditTotal(identity.userId, period.day, now)
      : Promise.resolve(0),
  ]);
  const result = makeUsageResult(
    identity,
    period,
    limit,
    grantedCredits,
    usage?.count ?? 0,
    false,
  );
  return { ...result, allowed: result.remaining > 0 };
}

export async function consumeAiDailyQuota(
  identity: AiUsageIdentity,
  limit: number,
  now = new Date(),
): Promise<AiUsageResult> {
  const period = getUsagePeriod(now);

  if (limit <= 0) {
    return makeUsageResult(identity, period, 0, 0, 0, false);
  }

  const id = getUsageId(identity, period.day);
  const collection = await getUsageCollection();
  const grantedCredits =
    identity.kind === "account"
      ? await getAiDailyCreditTotal(identity.userId, period.day, now)
      : 0;
  const effectiveLimit = limit + grantedCredits;
  const filter = { _id: id, count: { $lt: effectiveLimit } };
  const update = {
    $inc: { count: 1 },
    $setOnInsert: {
      kind: identity.kind,
      day: period.day,
      expiresAt: period.expiresAt,
    },
  };

  let usage: AiUsageDocument | null;
  try {
    usage = await collection.findOneAndUpdate(filter, update, {
      upsert: true,
      returnDocument: "after",
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    usage = await collection.findOneAndUpdate(filter, { $inc: { count: 1 } }, {
      returnDocument: "after",
    });
  }

  if (!usage) {
    return makeUsageResult(
      identity,
      period,
      limit,
      grantedCredits,
      effectiveLimit,
      false,
    );
  }

  const result = makeUsageResult(
    identity,
    period,
    limit,
    grantedCredits,
    usage.count,
    true,
  );
  if (identity.kind === "account" && usage.count > limit) {
    try {
      await recordAdminAction(
        identity.userId,
        "use_ai_credit",
        identity.userId,
        { day: period.day, amount: 1, remaining: result.extraRemaining },
      );
    } catch (error) {
      console.error("Could not record extra AI credit usage.", error);
    }
  }
  return result;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
