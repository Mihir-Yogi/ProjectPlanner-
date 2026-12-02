import { isProjectId } from "./project-schema";

export type ShowcaseLink = {
  label: string;
  url: string;
};

export type ShowcaseProject = {
  id: string;
  title: string;
  description: string;
  imageDataUrl: string | null;
  liveUrl: string;
  links: ShowcaseLink[];
  createdAt: string;
  updatedAt: string;
};

export type ShowcaseProjectDraft = Omit<
  ShowcaseProject,
  "id" | "createdAt" | "updatedAt"
>;

const MAX_IMAGE_DATA_URL_LENGTH = 1_050_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length <= maxLength;
}

export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isShowcaseLink(value: unknown): value is ShowcaseLink {
  return (
    isRecord(value) &&
    isString(value.label, 60) &&
    value.label.trim().length > 0 &&
    isHttpUrl(value.url)
  );
}

function isImageDataUrl(value: unknown): value is string | null {
  if (value === null) {
    return true;
  }

  return (
    isString(value, MAX_IMAGE_DATA_URL_LENGTH) &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

export function isShowcaseProjectDraft(
  value: unknown,
): value is ShowcaseProjectDraft {
  return (
    isRecord(value) &&
    isString(value.title, 120) &&
    value.title.trim().length > 0 &&
    isString(value.description, 2000) &&
    value.description.trim().length > 0 &&
    isImageDataUrl(value.imageDataUrl) &&
    isHttpUrl(value.liveUrl) &&
    Array.isArray(value.links) &&
    value.links.length <= 8 &&
    value.links.every(isShowcaseLink)
  );
}

export function isShowcaseProject(value: unknown): value is ShowcaseProject {
  if (!isRecord(value)) {
    return false;
  }

  const id = value.id;
  const createdAt = value.createdAt;
  const updatedAt = value.updatedAt;

  return (
    isShowcaseProjectDraft(value) &&
    isProjectId(id) &&
    isString(createdAt, 64) &&
    Number.isFinite(Date.parse(createdAt)) &&
    isString(updatedAt, 64) &&
    Number.isFinite(Date.parse(updatedAt))
  );
}

export function normalizeShowcaseProjectDraft(
  project: ShowcaseProjectDraft,
): ShowcaseProjectDraft {
  return {
    title: project.title.trim(),
    description: project.description.trim(),
    imageDataUrl: project.imageDataUrl,
    liveUrl: project.liveUrl.trim(),
    links: project.links.map((link) => ({
      label: link.label.trim(),
      url: link.url.trim(),
    })),
  };
}
