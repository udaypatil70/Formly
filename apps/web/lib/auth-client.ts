import { createAuthClient } from "better-auth/react";

import { getApiOrigin } from "./api-origin";

/**
 * Better Auth client for the API server. The server mounts Better Auth with
 * `basePath: "/auth"` (see packages/services/auth.ts), so the client must use
 * the same path. Requests are POSTed to the API origin, not the web origin.
 */
export const authClient = createAuthClient({
  baseURL: getApiOrigin(),
  basePath: "/auth",
});
