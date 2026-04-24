import { Router, type IRouter } from "express";
import { and, eq, asc, desc } from "drizzle-orm";
import { db, mealsTable, plansTable, planEntriesTable, userSettingsTable } from "@workspace/db";
import { GeneratePlanBody, GeneratePlanResponse, GetCurrentPlanResponse } from "@workspace/api-zod";
import { generatePlan } from "../lib/planGenerator";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use(requireAuth);

function serializeMeal(meal: typeof mealsTable.$inferSelect) {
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

async function loadCurrentPlanShape(userId: string) {
  const [plan] = await db
    .select()
    .from(plansTable)
    .where(and(eq(plansTable.isCurrent, true), eq(plansTable.userId, userId)))
    .orderBy(desc(plansTable.createdAt))
    .limit(1);
  if (!plan) return null;

  const rows = await db
    .select({
      entry: planEntriesTable,
      meal: mealsTable,
    })
    .from(planEntriesTable)
    .innerJoin(mealsTable, eq(planEntriesTable.mealId, mealsTable.id))
    .where(eq(planEntriesTable.planId, plan.id))
    .orderBy(asc(planEntriesTable.position));

  return {
    id: plan.id,
    entries: rows.map((r) => ({
      id: String(r.entry.id),
      meal: serializeMeal(r.meal),
      plannedType: r.entry.plannedType as "Lunch" | "Dinner",
      isLeftover: r.entry.isLeftover,
      position: r.entry.position,
    })),
    constraintsRelaxed: plan.constraintsRelaxed,
    message: plan.message,
    createdAt: plan.createdAt.toISOString(),
  };
}

router.post("/plan/generate", async (req, res): Promise<void> => {
  const parsed = GeneratePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const meals = await db.select().from(mealsTable).where(eq(mealsTable.userId, req.userId!));

  const [settings] = await db
    .select()
    .from(userSettingsTable)
    .where(eq(userSettingsTable.userId, req.userId!));

  const includeHidden = parsed.data.includeHidden ?? false;
  const tagFilter = (parsed.data.tags ?? []).map((t) => t.trim()).filter(Boolean);

  let pool = meals;
  if (!includeHidden) pool = pool.filter((m) => !m.isHidden);
  if (tagFilter.length > 0) {
    pool = pool.filter((m) => (m.tags ?? []).some((t) => tagFilter.includes(t)));
  }

  const result = generatePlan({
    pool,
    lunchCount: parsed.data.lunchCount,
    dinnerCount: parsed.data.dinnerCount,
    householdSize: parsed.data.householdSize,
    proteinLimits: settings?.proteinLimits ?? {},
    defaultMaxPerProtein: settings?.defaultMaxPerProtein ?? 3,
  });

  // Replace current plan for this user
  await db
    .update(plansTable)
    .set({ isCurrent: false })
    .where(and(eq(plansTable.isCurrent, true), eq(plansTable.userId, req.userId!)));

  const [plan] = await db
    .insert(plansTable)
    .values({
      userId: req.userId!,
      isCurrent: true,
      constraintsRelaxed: result.constraintsRelaxed,
      message: result.message,
    })
    .returning();

  if (result.entries.length > 0 && plan) {
    await db.insert(planEntriesTable).values(
      result.entries.map((entry, index) => ({
        planId: plan.id,
        mealId: entry.meal.id,
        plannedType: entry.plannedType,
        isLeftover: entry.isLeftover,
        position: index,
      })),
    );
  }

  const shape = await loadCurrentPlanShape(req.userId!);
  res.json(GeneratePlanResponse.parse(shape));
});

router.get("/plan/current", async (req, res): Promise<void> => {
  const shape = await loadCurrentPlanShape(req.userId!);
  res.json(GetCurrentPlanResponse.parse(shape));
});

router.delete("/plan/current", async (req, res): Promise<void> => {
  await db
    .update(plansTable)
    .set({ isCurrent: false })
    .where(and(eq(plansTable.isCurrent, true), eq(plansTable.userId, req.userId!)));
  res.sendStatus(204);
});

export default router;
