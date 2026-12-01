import "server-only";

import { auth } from "@clerk/nextjs/server";

const MAX_PROJECT_REQUEST_BYTES = 2_000_000;

export async function getAuthenticatedUserId() {
  const { userId } = await auth();
  return userId;
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_PROJECT_REQUEST_BYTES) {
    return undefined;
  }

  let serialized: string;
  try {
    serialized = await request.text();
  } catch {
    return undefined;
  }

  if (new TextEncoder().encode(serialized).byteLength > MAX_PROJECT_REQUEST_BYTES) {
    return undefined;
  }

  try {
    return JSON.parse(serialized) as unknown;
  } catch {
    return undefined;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function projectApiResponse(
  body: unknown,
  status = 200,
): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}

export function requireSameOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return projectApiResponse({ error: "This request origin is not allowed." }, 403);
  }

  return null;
}
