import { z } from "zod";

export const notificationPreferencesSchema = z.object({
  newResponse: z.boolean(),
  weeklySummary: z.boolean(),
  productUpdates: z.boolean(),
});

export const notificationPatchInputSchema = notificationPreferencesSchema.partial();

export const notificationPatchSchema = notificationPatchInputSchema.refine(
  (value) => Object.keys(value).length > 0,
  "At least one preference is required",
);
