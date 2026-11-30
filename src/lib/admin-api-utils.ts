import "server-only";

import { authorizeAdminApi } from "./admin-access";
import { projectApiResponse } from "./project-api-utils";

export async function requireAdminApi() {
  return authorizeAdminApi();
}

export function requireSameOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return projectApiResponse({ error: "This request origin is not allowed." }, 403);
  }

  return null;
}
