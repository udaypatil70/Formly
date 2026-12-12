import cors, { type CorsOptions } from "cors";
import type { RequestHandler } from "express";
import { isPublicTrpcBatchPath } from "@repo/api/shared/public-procedures";

export type CorsPolicy = "protected" | "public" | "bypass";

export interface CorsRequest {
  method: string;
  path: string;
  search?: string;
  origin?: string;
}

const PROTECTED_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const PUBLIC_METHODS = ["GET", "POST", "OPTIONS"];
const ALLOWED_HEADERS = ["Content-Type", "Authorization", "x-formly-visitor", "trpc-accept"];

function normalizePath(path: string): string {
  if (path.length > 1 && path.endsWith("/")) {
    return path.slice(0, -1);
  }
  return path;
}

function trpcProcedurePath(path: string): string | null {
  if (path === "/trpc") return "";
  if (!path.startsWith("/trpc/")) return null;
  const raw = path.slice("/trpc/".length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function hasSignedUploadParams(search: string | undefined): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  return Boolean(params.get("sig") && params.get("expires"));
}

export function classifyCorsRequest(
  request: CorsRequest,
  allowedOrigins: ReadonlySet<string>,
): CorsPolicy {
  const method = request.method.toUpperCase();
  const path = normalizePath(request.path);

  if (path === "/api/payments/webhook") {
    return "bypass";
  }

  const trpcPath = trpcProcedurePath(path);
  if (trpcPath !== null) {
    return isPublicTrpcBatchPath(trpcPath) ? "public" : "protected";
  }

  if (method === "POST" && path === "/upload") {
    return "public";
  }

  if (method === "GET" && path.startsWith("/uploads/avatars/")) {
    return "public";
  }

  if (method === "GET" && path.startsWith("/uploads/")) {
    return hasSignedUploadParams(request.search) ? "public" : "protected";
  }

  if (method === "POST" && path === "/api/payments/create-order") {
    return request.origin && allowedOrigins.has(request.origin) ? "protected" : "public";
  }

  if (method === "GET" && /^\/api\/public\/forms\/[^/]+$/.test(path)) {
    return "public";
  }

  if (method === "POST" && /^\/api\/public\/forms\/[^/]+\/responses$/.test(path)) {
    return "public";
  }

  if (method === "GET" && path === "/api/explore/forms") {
    return "public";
  }

  return "protected";
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function createCorsMiddleware(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);

  const protectedOptions: CorsOptions = {
    origin: (origin, callback) => {
      if (!origin || allowed.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: PROTECTED_METHODS,
    allowedHeaders: ALLOWED_HEADERS,
    maxAge: 600,
    optionsSuccessStatus: 204,
  };

  const publicOptions: CorsOptions = {
    origin: "*",
    credentials: false,
    methods: PUBLIC_METHODS,
    allowedHeaders: ALLOWED_HEADERS,
    maxAge: 600,
    optionsSuccessStatus: 204,
  };

  const protectedCors = cors(protectedOptions);
  const publicCors = cors(publicOptions);

  return (req, res, next) => {
    const requestedMethod = headerValue(req.headers["access-control-request-method"]);
    const method = requestedMethod?.trim() || req.method;
    const queryIndex = req.url.indexOf("?");
    const search = queryIndex >= 0 ? req.url.slice(queryIndex + 1) : "";

    const policy = classifyCorsRequest(
      {
        method,
        path: req.path,
        search,
        origin: headerValue(req.headers.origin),
      },
      allowed,
    );

    if (policy === "bypass") {
      return next();
    }

    res.vary("Origin");
    const middleware = policy === "public" ? publicCors : protectedCors;
    return middleware(req, res, next);
  };
}
