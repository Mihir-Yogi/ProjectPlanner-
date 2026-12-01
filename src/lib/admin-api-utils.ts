import "server-only";

import { authorizeAdminApi } from "./admin-access";
import { requireSameOrigin } from "./project-api-utils";

export async function requireAdminApi() {
  return authorizeAdminApi();
}

export { requireSameOrigin };
