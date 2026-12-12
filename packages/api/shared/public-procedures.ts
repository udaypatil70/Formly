export const PUBLIC_TRPC_PROCEDURES = new Set([
  "public.getFormBySlug",
  "public.resolveDomain",
  "public.saveDraft",
  "public.getDraft",
  "public.deleteDraft",
  "public.submitResponse",
  "public.getResponseForEdit",
  "public.updateOwnResponse",
  "public.getExploreForms",
  "payment.createOrder",
]);

export function isPublicTrpcProcedurePath(path: string): boolean {
  return PUBLIC_TRPC_PROCEDURES.has(path);
}

export function isPublicTrpcBatchPath(path: string): boolean {
  if (!path.trim()) return false;
  return path.split(",").every((entry) => isPublicTrpcProcedurePath(entry.trim()));
}
