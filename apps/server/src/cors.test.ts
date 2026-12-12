import assert from "node:assert/strict";
import test from "node:test";

import { isPublicTrpcBatchPath } from "@repo/api/shared/public-procedures";
import { classifyCorsRequest } from "./cors";

const allowed = new Set(["http://localhost:3000", "https://app.example.com"]);

test("a tRPC batch is public only when every procedure is public", () => {
  assert.equal(
    isPublicTrpcBatchPath("public.getFormBySlug,public.resolveDomain,payment.createOrder"),
    true,
  );
  assert.equal(isPublicTrpcBatchPath("public.getFormBySlug"), true);
  assert.equal(isPublicTrpcBatchPath("public.getFormBySlug,form.list"), false);
  assert.equal(isPublicTrpcBatchPath("form.list,public.getFormBySlug"), false);
  assert.equal(isPublicTrpcBatchPath("form.list"), false);
  assert.equal(isPublicTrpcBatchPath("public.getFormBySlug,"), false);
  assert.equal(isPublicTrpcBatchPath(""), false);
});

test("tRPC request paths use the public/protected classification", () => {
  assert.equal(
    classifyCorsRequest(
      { method: "POST", path: "/trpc/public.submitResponse,public.saveDraft" },
      allowed,
    ),
    "public",
  );
  assert.equal(
    classifyCorsRequest({ method: "POST", path: "/trpc/public.submitResponse,form.list" }, allowed),
    "protected",
  );
  assert.equal(classifyCorsRequest({ method: "GET", path: "/trpc" }, allowed), "protected");
});

test("public endpoints are public and the webhook bypasses CORS", () => {
  assert.equal(
    classifyCorsRequest(
      { method: "POST", path: "/upload", origin: "https://custom.example" },
      allowed,
    ),
    "public",
  );
  assert.equal(
    classifyCorsRequest(
      {
        method: "POST",
        path: "/api/public/forms/demo/responses",
        origin: "https://custom.example",
      },
      allowed,
    ),
    "public",
  );
  assert.equal(
    classifyCorsRequest(
      { method: "GET", path: "/api/public/forms/demo", origin: "https://custom.example" },
      allowed,
    ),
    "public",
  );
  assert.equal(
    classifyCorsRequest(
      { method: "GET", path: "/api/explore/forms", origin: "https://custom.example" },
      allowed,
    ),
    "public",
  );
  assert.equal(
    classifyCorsRequest(
      { method: "GET", path: "/uploads/abc", search: "sig=x&expires=1" },
      allowed,
    ),
    "public",
  );
  assert.equal(classifyCorsRequest({ method: "GET", path: "/uploads/abc" }, allowed), "protected");
  assert.equal(
    classifyCorsRequest({ method: "POST", path: "/api/payments/webhook" }, allowed),
    "bypass",
  );
});

test("payment order creation depends on the origin allowlist", () => {
  assert.equal(
    classifyCorsRequest(
      {
        method: "POST",
        path: "/api/payments/create-order",
        origin: "http://localhost:3000",
      },
      allowed,
    ),
    "protected",
  );
  assert.equal(
    classifyCorsRequest(
      {
        method: "POST",
        path: "/api/payments/create-order",
        origin: "https://custom.example",
      },
      allowed,
    ),
    "public",
  );
});

test("unknown paths default to protected", () => {
  assert.equal(classifyCorsRequest({ method: "GET", path: "/api/forms" }, allowed), "protected");
});
