import "server-only";

import { connection } from "next/server";
import type { Collection } from "mongodb";
import { getProjectPlannerDatabase } from "./mongodb";

export type SiteSettings = {
  brandName: string;
  tagline: string;
  signupsEnabled: boolean;
  guidedDiscoveryEnabled: boolean;
  guestAiRequestsPerDay: number;
  signedInAiRequestsPerDay: number;
};

type SiteSettingsDocument = SiteSettings & {
  _id: "global";
  updatedAt: string;
  updatedBy: string;
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brandName: "ProjectPlanner",
  tagline: "Turn the next good idea into a plan you can follow.",
  signupsEnabled: true,
  guidedDiscoveryEnabled: true,
  guestAiRequestsPerDay: 10,
  signedInAiRequestsPerDay: 20,
};

function getSettingsCollection(): Promise<Collection<SiteSettingsDocument>> {
  return getProjectPlannerDatabase().then((database) =>
    database.collection<SiteSettingsDocument>("siteSettings"),
  );
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const collection = await getSettingsCollection();
  const settings = await collection.findOne(
    { _id: "global" },
    {
      projection: {
        brandName: 1,
        tagline: 1,
        signupsEnabled: 1,
        guidedDiscoveryEnabled: 1,
        guestAiRequestsPerDay: 1,
        signedInAiRequestsPerDay: 1,
      },
    },
  );

  if (!settings) {
    return { ...DEFAULT_SITE_SETTINGS };
  }

  const parsedSettings = parseSiteSettings(settings);
  if (!parsedSettings) {
    throw new Error("Stored site settings are invalid.");
  }

  return parsedSettings;
}

export async function getSiteSettingsOrDefault(): Promise<{
  settings: SiteSettings;
  unavailable: boolean;
}> {
  await connection();

  try {
    return { settings: await getSiteSettings(), unavailable: false };
  } catch (error) {
    console.error("Could not load live site settings; using safe defaults.", error);
    return {
      settings: { ...DEFAULT_SITE_SETTINGS },
      unavailable: true,
    };
  }
}

export function parseSiteSettings(value: unknown): SiteSettings | null {
  if (!isRecord(value)) {
    return null;
  }

  const guestAiRequestsPerDay =
    value.guestAiRequestsPerDay ?? DEFAULT_SITE_SETTINGS.guestAiRequestsPerDay;
  const signedInAiRequestsPerDay =
    value.signedInAiRequestsPerDay ??
    DEFAULT_SITE_SETTINGS.signedInAiRequestsPerDay;

  if (
    typeof value.brandName !== "string" ||
    value.brandName.trim().length === 0 ||
    value.brandName.trim().length > 80 ||
    typeof value.tagline !== "string" ||
    value.tagline.trim().length === 0 ||
    value.tagline.trim().length > 180 ||
    typeof value.signupsEnabled !== "boolean" ||
    typeof value.guidedDiscoveryEnabled !== "boolean" ||
    !isValidAiDailyLimit(guestAiRequestsPerDay) ||
    !isValidAiDailyLimit(signedInAiRequestsPerDay)
  ) {
    return null;
  }

  return {
    brandName: value.brandName.trim(),
    tagline: value.tagline.trim(),
    signupsEnabled: value.signupsEnabled,
    guidedDiscoveryEnabled: value.guidedDiscoveryEnabled,
    guestAiRequestsPerDay,
    signedInAiRequestsPerDay,
  };
}

function isValidAiDailyLimit(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function saveSiteSettings(
  settings: SiteSettings,
  updatedBy: string,
): Promise<void> {
  const collection = await getSettingsCollection();
  await collection.updateOne(
    { _id: "global" },
    {
      $set: {
        ...settings,
        updatedAt: new Date().toISOString(),
        updatedBy,
      },
      $setOnInsert: { _id: "global" },
    },
    { upsert: true },
  );
}
