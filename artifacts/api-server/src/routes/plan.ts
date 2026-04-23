import { Router, type IRouter } from "express";
import { eq, asc, desc } from "drizzle-orm";
import { db, mealsTable, plansTable, planEntriesTable } from "@workspace/db";
import { GeneratePlanBody, GeneratePlanResponse, GetCurrentPlanResponse } from "@workspace/api-zod";
import { generatePlan } from "../lib/planGenerator";

const router: IRouter = Router();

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
    servings: meal.servings,
    createdAt: meal.createdAt.toISOString(),
    updatedAt: meal.updatedAt.toISOString(),
  };
}

async function loadCurrentPlanShape() {
  const [plan] = await db
    .select()
    .from(plansTable)
    .where(eq(plansTable.isCurrent, true))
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

  const meals = await db.select().from(mealsTable);
  const result = generatePlan({
    pool: meals,
    lunchCount: parsed.data.lunchCount,
    dinnerCount: parsed.data.dinnerCount,
    householdSize: parsed.data.householdSize,
  });

  // Replace current plan
  await db.update(plansTable).set({ isCurrent: false }).where(eq(plansTable.isCurrent, true));

  const [plan] = await db
    .insert(plansTable)
    .values({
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

  const shape = await loadCurrentPlanShape();
  res.json(GeneratePlanResponse.parse(shape));
});

router.get("/plan/current", async (_req, res): Promise<void> => {
  const shape = await loadCurrentPlanShape();
  res.json(GetCurrentPlanResponse.parse(shape));
});

router.delete("/plan/current", async (_req, res): Promise<void> => {
  await db.update(plansTable).set({ isCurrent: false }).where(eq(plansTable.isCurrent, true));
  res.sendStatus(204);
});

export default router;
