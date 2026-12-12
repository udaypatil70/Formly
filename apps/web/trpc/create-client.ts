import { httpLink, httpBatchStreamLink, splitLink } from "@repo/api/client";
import { isPublicTrpcProcedurePath } from "@repo/api/shared/public-procedures";

import { getApiOrigin } from "~/lib/api-origin";
import { getVisitorId } from "~/lib/visitor";

const API_URL = `${getApiOrigin()}/trpc`;

interface CreateTRPCHttpBatchClientClientOpts {
  enableStreaming?: boolean;
}

export const createTRPCHttpBatchClientClient = (opts?: CreateTRPCHttpBatchClientClientOpts) => {
  const createLink = (credentials: RequestCredentials) => {
    const c = opts?.enableStreaming ? httpBatchStreamLink : httpLink;
    return c({
      url: API_URL,
      headers() {
        const visitorId = getVisitorId();
        return visitorId ? { "x-formly-visitor": visitorId } : {};
      },
      fetch(url, options) {
        return fetch(url, {
          ...options,
          credentials,
        });
      },
    });
  };

  return splitLink({
    condition: (op) => isPublicTrpcProcedurePath(op.path),
    true: createLink("omit"),
    false: createLink("include"),
  });
};
