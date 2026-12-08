import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { logger } from "@repo/logger";
import cors from "cors";

import * as trpcExpress from "@trpc/server/adapters/express";
import { generateOpenApiDocument, createOpenApiExpressMiddleware } from "trpc-to-openapi";
import { apiReference } from "@scalar/express-api-reference";

import { serverRouter, createContext } from "@repo/api/server";
import { db, sql } from "@repo/db";
import { authHandler } from "@repo/services/auth";

import { env } from "./env";
import { uploadsRouter } from "./uploads";
import { paymentsRouter } from "./payments";
import { securityHeaders, enforceTrustedOrigin } from "./security";
import { analyticsEventsRouter } from "./analytics-events-route";

export const app = express();

// Behind a reverse proxy (Fly/Railway/Vercel/nginx) `req.ip` must reflect the
// real client or every IP-based rate limit keys off the proxy's own address.
// Only trust the forwarded header when the deployment actually sits behind one.
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", process.env.TRUST_PROXY);
}
app.disable("x-powered-by");

const openApiDocument = generateOpenApiDocument(serverRouter, {
  title: "Formly OpenAPI",
  version: "1.0.0",
  baseUrl: env.BASE_URL.concat("/api"),
});

// FRONTEND_URL may hold a comma-separated list of allowed origins
// (e.g. "https://app.vercel.app,https://app-git-main.vercel.app").
const allowedOrigins = env.FRONTEND_URL.split(",")
  .map((value) => value.trim())
  .filter(Boolean);

app.use(securityHeaders);
app.use(enforceTrustedOrigin(allowedOrigins));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

// Mount before JSON parsing so Better Auth can read the original request stream.
app.use("/auth", authHandler);

app.use(
  express.json({
    // Bound request bodies so a single client cannot exhaust memory.
    limit: "1mb",
    verify: (req, _res, buf) => {
      // Keep the raw request body for signed webhooks (Razorpay signatures
      // are computed over the exact bytes sent).
      if (buf?.length) {
        (req as Express.Request & { rawBody?: Buffer }).rawBody = buf;
      }
    },
  }),
);

app.get("/", (_req, res) => {
  return res.json({ message: "Formly is up and running..." });
});

app.get("/health", (_req, res) => {
  return res.json({ message: "Formly server is healthy", healthy: true });
});

app.get("/ready", async (_req, res) => {
  let timeout: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Readiness check timed out")),
          2_000,
        );
      }),
    ]);
    return res.json({ status: "ok", db: "up" });
  } catch (error) {
    logger.error("Readiness check failed", { error });
    return res.status(503).json({ status: "unavailable", db: "down" });
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
});

logger.debug(`openapi.json: ${env.BASE_URL}/openapi.json`);
app.get("/openapi.json", (_req, res) => {
  return res.json(openApiDocument);
});

logger.debug(`docs: ${env.BASE_URL}/docs`);
app.use("/docs", apiReference({ url: "/openapi.json" }));

// File uploads + downloads (multipart endpoint + immutable file serving).
app.use(uploadsRouter(env.UPLOADS_DIR));

app.use(
  "/api/payments",
  paymentsRouter(),
);

app.use(analyticsEventsRouter());

app.use(
  "/api",
  createOpenApiExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

app.use(
  "/trpc",
  trpcExpress.createExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

app.use((_req, res) => {
  return res.status(404).json({ error: "Not found" });
});

app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    return next(error);
  }

  const rawStatus =
    typeof error === "object" && error !== null
      ? "status" in error
        ? error.status
        : "statusCode" in error
          ? error.statusCode
          : undefined
      : undefined;
  const status =
    typeof rawStatus === "number" && rawStatus >= 400 && rawStatus <= 599
      ? rawStatus
      : 500;

  logger.error("Unhandled request error", {
    error,
    method: req.method,
    path: req.path,
    status,
  });

  return res.status(status).json({
    error: status >= 500 ? "Internal server error" : "Bad request",
  });
});

export default app;
