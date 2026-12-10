import { db } from "./index";
import { eq } from "drizzle-orm";
import { fieldsTable, formsTable } from "./schema";
import { seeds as themeSeeds } from "./seed-themes";
import { SYSTEM_ID } from "./seed-templates";

type SamplePublicForm = {
  id: string;
  title: string;
  description: string;
  slug: string;
  themeName: string;
  fields: { type: "short_text" | "long_text"; label: string; required: boolean }[];
  expiry?: string;
};

const sampleForms: SamplePublicForm[] = [
  {
    id: "30000000-0000-4000-8000-000000000001",
    title: "Product Feedback",
    description: "Tell us what is working well and what we can improve next.",
    slug: "community-product-feedback",
    themeName: "Warm Minimal",
    fields: [
      { type: "short_text", label: "What do you use the product for?", required: true },
      { type: "short_text", label: "How often do you use it?", required: true },
      { type: "long_text", label: "What is working especially well?", required: true },
      { type: "long_text", label: "What should we improve?", required: true },
      { type: "short_text", label: "May we follow up with you?", required: false },
    ],
  },
  {
    id: "30000000-0000-4000-8000-000000000002",
    title: "Retro Arcade Night",
    description: "Help plan a friendly evening of classic games and pixel-perfect nostalgia.",
    slug: "community-retro-arcade-night",
    themeName: "Retro Arcade",
    fields: [
      { type: "short_text", label: "Which classic game would you play?", required: true },
      { type: "short_text", label: "What day works best for you?", required: true },
      { type: "short_text", label: "How many people are coming with you?", required: true },
      {
        type: "short_text",
        label: "Which console or arcade era is your favorite?",
        required: false,
      },
      { type: "long_text", label: "Any accessibility or setup requests?", required: false },
    ],
  },
  {
    id: "30000000-0000-4000-8000-000000000003",
    title: "Anime Club Meetup",
    description: "Choose the next screening and help us make the meetup welcoming for everyone.",
    slug: "community-anime-club-meetup",
    themeName: "Sakura Blossom",
    fields: [
      { type: "short_text", label: "What should we watch?", required: true },
      { type: "short_text", label: "Which genre would you like to explore?", required: true },
      { type: "short_text", label: "What date works best for you?", required: true },
      { type: "short_text", label: "How many guests will join you?", required: false },
      { type: "long_text", label: "What would make the meetup great?", required: false },
    ],
  },
  {
    id: "30000000-0000-4000-8000-000000000004",
    title: "Neon Night Market",
    description: "Share your interests for a colorful evening of local makers, food and music.",
    slug: "community-neon-night-market",
    themeName: "Neon Wave",
    fields: [
      { type: "short_text", label: "What is your name or business name?", required: true },
      { type: "short_text", label: "Which market area interests you most?", required: true },
      { type: "short_text", label: "What would you like to see at the market?", required: true },
      { type: "short_text", label: "Which evening can you attend?", required: true },
      { type: "long_text", label: "Any suggestions for the event?", required: false },
    ],
  },
  {
    id: "30000000-0000-4000-8000-000000000005",
    title: "Forest Cleanup Volunteer",
    description: "Sign up to help care for local trails and green spaces.",
    slug: "community-forest-cleanup",
    themeName: "Quiet Forest",
    fields: [
      { type: "short_text", label: "What should we call you?", required: true },
      { type: "short_text", label: "Which cleanup shift suits you?", required: true },
      {
        type: "short_text",
        label: "Which trail or area would you like to help with?",
        required: true,
      },
      {
        type: "long_text",
        label: "Do you have relevant experience or equipment?",
        required: false,
      },
      { type: "long_text", label: "Do you have any accessibility needs?", required: false },
    ],
  },
  {
    id: "30000000-0000-4000-8000-000000000006",
    title: "Winter Workshop Registration",
    description: "This sample listing is expired so you can test the closed-form experience.",
    slug: "community-winter-workshop",
    themeName: "Clean Slate",
    expiry: "2020-01-01T00:00:00.000Z",
    fields: [
      { type: "short_text", label: "What is your name?", required: true },
      { type: "short_text", label: "Which workshop would you attend?", required: true },
      { type: "short_text", label: "Which date or time works for you?", required: true },
      { type: "long_text", label: "What would you like to learn?", required: false },
      { type: "long_text", label: "Do you need any accommodations?", required: false },
    ],
  },
];

function getThemeId(name: string): string {
  const theme = themeSeeds.find((candidate) => candidate.name === name);
  if (!theme) throw new Error(`Missing sample form theme: ${name}`);
  return theme.id;
}

export async function seedPublicForms(): Promise<void> {
  let created = 0;
  for (const sample of sampleForms) {
    const inserted = await db
      .insert(formsTable)
      .values({
        id: sample.id,
        ownerId: SYSTEM_ID,
        title: sample.title,
        description: sample.description,
        slug: sample.slug,
        status: "published",
        visibility: "public",
        archived: false,
        isFeatured: false,
        isTemplate: false,
        themeId: getThemeId(sample.themeName),
        settings: sample.expiry ? { expiry: sample.expiry } : {},
      })
      .onConflictDoNothing()
      .returning({ id: formsTable.id })
      .execute();

    if (inserted.length > 0) created += 1;
    const [existingForm] =
      inserted.length > 0
        ? [{ id: sample.id }]
        : await db
            .select({ id: formsTable.id })
            .from(formsTable)
            .where(eq(formsTable.id, sample.id))
            .limit(1)
            .execute();
    if (!existingForm) continue;

    const existingFields = await db
      .select({ order: fieldsTable.order })
      .from(fieldsTable)
      .where(eq(fieldsTable.formId, sample.id))
      .execute();
    const nextOrder =
      existingFields.reduce((highest, field) => Math.max(highest, field.order), -1) + 1;
    const fieldsToAdd = sample.fields.slice(existingFields.length);
    if (fieldsToAdd.length === 0) continue;

    await db
      .insert(fieldsTable)
      .values(
        fieldsToAdd.map((field, index) => ({
          formId: sample.id,
          type: field.type,
          label: field.label,
          required: field.required,
          order: nextOrder + index,
        })),
      )
      .execute();
  }

  console.log(`Seeded public forms. Created: ${created}, samples: ${sampleForms.length}`);
}
