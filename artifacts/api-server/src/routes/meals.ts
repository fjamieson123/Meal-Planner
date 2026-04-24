import { Router, type IRouter } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, mealsTable } from "@workspace/db";
import {
  CreateMealBody,
  UpdateMealBody,
  GetMealParams,
  UpdateMealParams,
  DeleteMealParams,
  ListMealsResponse,
  GetMealResponse,
  UpdateMealResponse,
  GetMealStatsResponse,
  ListMealTagsResponse,
  SetMealHiddenParams,
  SetMealHiddenBody,
  SetMealHiddenResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use(requireAuth);

function serialize(meal: typeof mealsTable.$inferSelect) {
  return {
    id: meal.id,
    name: meal.name,
    proteinType: meal.proteinType,
    notes: meal.notes,
    recipeText: meal.recipeText,
    recipeURL: meal.recipeURL,
    ingredients: meal.ingredients ?? [],
    mealType: meal.mealType as "Lunch" | "Dinner" | "Both",
    isLeftoverFriendly: meal.isLeftoverFriendly,
    isHidden: meal.isHidden,
    tags: meal.tags ?? [],
    servings: meal.servings,
    createdAt: meal.createdAt.toISOString(),
    updatedAt: meal.updatedAt.toISOString(),
  };
}

function cleanTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<string>();
  for (const t of input) {
    if (typeof t !== "string") continue;
    const trimmed = t.trim();
    if (trimmed.length === 0 || trimmed.length > 40) continue;
    out.add(trimmed);
  }
  return Array.from(out);
}

router.get("/meals", async (req, res): Promise<void> => {
  const meals = await db
    .select()
    .from(mealsTable)
    .where(eq(mealsTable.userId, req.userId!))
    .orderBy(mealsTable.name);
  res.json(ListMealsResponse.parse(meals.map(serialize)));
});

router.get("/meals/stats", async (req, res): Promise<void> => {
  const meals = await db.select().from(mealsTable).where(eq(mealsTable.userId, req.userId!));
  const byProteinMap = new Map<string, number>();
  const byMealTypeMap = new Map<string, number>();
  let leftoverCount = 0;
  for (const m of meals) {
    byProteinMap.set(m.proteinType, (byProteinMap.get(m.proteinType) ?? 0) + 1);
    byMealTypeMap.set(m.mealType, (byMealTypeMap.get(m.mealType) ?? 0) + 1);
    if (m.isLeftoverFriendly) leftoverCount++;
  }
  const stats = {
    total: meals.length,
    byProtein: Array.from(byProteinMap.entries())
      .map(([proteinType, count]) => ({ proteinType, count }))
      .sort((a, b) => b.count - a.count),
    byMealType: (["Lunch", "Dinner", "Both"] as const).map((mealType) => ({
      mealType,
      count: byMealTypeMap.get(mealType) ?? 0,
    })),
    leftoverFriendlyCount: leftoverCount,
  };
  res.json(GetMealStatsResponse.parse(stats));
});

router.get("/meals/tags", async (req, res): Promise<void> => {
  const meals = await db
    .select({ tags: mealsTable.tags })
    .from(mealsTable)
    .where(eq(mealsTable.userId, req.userId!));
  const set = new Set<string>();
  for (const m of meals) {
    for (const t of m.tags ?? []) set.add(t);
  }
  res.json(ListMealTagsResponse.parse(Array.from(set).sort((a, b) => a.localeCompare(b))));
});

router.post("/meals", async (req, res): Promise<void> => {
  const parsed = CreateMealBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [meal] = await db
    .insert(mealsTable)
    .values({
      userId: req.userId!,
      name: parsed.data.name,
      proteinType: parsed.data.proteinType,
      notes: parsed.data.notes ?? null,
      recipeText: parsed.data.recipeText ?? null,
      recipeURL: parsed.data.recipeURL ?? null,
      ingredients: parsed.data.ingredients ?? [],
      mealType: parsed.data.mealType,
      isLeftoverFriendly: parsed.data.isLeftoverFriendly,
      isHidden: parsed.data.isHidden ?? false,
      tags: cleanTags(parsed.data.tags),
      servings: parsed.data.servings,
    })
    .returning();
  res.status(201).json(GetMealResponse.parse(serialize(meal!)));
});

router.get("/meals/:id", async (req, res): Promise<void> => {
  const params = GetMealParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [meal] = await db
    .select()
    .from(mealsTable)
    .where(and(eq(mealsTable.id, params.data.id), eq(mealsTable.userId, req.userId!)));
  if (!meal) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }
  res.json(GetMealResponse.parse(serialize(meal)));
});

router.patch("/meals/:id", async (req, res): Promise<void> => {
  const params = UpdateMealParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateMealBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [meal] = await db
    .update(mealsTable)
    .set({
      name: parsed.data.name,
      proteinType: parsed.data.proteinType,
      notes: parsed.data.notes ?? null,
      recipeText: parsed.data.recipeText ?? null,
      recipeURL: parsed.data.recipeURL ?? null,
      ingredients: parsed.data.ingredients ?? [],
      mealType: parsed.data.mealType,
      isLeftoverFriendly: parsed.data.isLeftoverFriendly,
      isHidden: parsed.data.isHidden ?? false,
      tags: cleanTags(parsed.data.tags),
      servings: parsed.data.servings,
    })
    .where(and(eq(mealsTable.id, params.data.id), eq(mealsTable.userId, req.userId!)))
    .returning();
  if (!meal) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }
  res.json(UpdateMealResponse.parse(serialize(meal)));
});

router.patch("/meals/:id/hidden", async (req, res): Promise<void> => {
  const params = SetMealHiddenParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = SetMealHiddenBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [meal] = await db
    .update(mealsTable)
    .set({ isHidden: body.data.isHidden })
    .where(and(eq(mealsTable.id, params.data.id), eq(mealsTable.userId, req.userId!)))
    .returning();
  if (!meal) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }
  res.json(SetMealHiddenResponse.parse(serialize(meal)));
});

router.delete("/meals/:id", async (req, res): Promise<void> => {
  const params = DeleteMealParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db
    .delete(mealsTable)
    .where(and(eq(mealsTable.id, params.data.id), eq(mealsTable.userId, req.userId!)));
  res.sendStatus(204);
});

void sql;

export default router;
