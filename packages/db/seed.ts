import { seedThemes } from "./seed-themes";
import { seedTemplates } from "./seed-templates";
import { seedPublicForms } from "./seed-public-forms";
import { seedPlanPrices } from "./seed-plan-prices";

/**
 * Seeds the plan price matrix, predefined theme library and template catalog.
 * Re-running safely upserts prices and no-ops on fixed theme/template IDs.
 *
 * Run with: pnpm run db:seed  (inside packages/db, with DATABASE_URL set)
 */
async function main() {
  await seedThemes();
  await seedTemplates();
  await seedPublicForms();
  await seedPlanPrices();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
