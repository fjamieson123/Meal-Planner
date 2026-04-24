import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { db, mealsTable, shoppingChecksTable } from "@workspace/db";
import {
  GetShoppingStateResponse,
  SetShoppingItemBody,
  SetShoppingItemResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use(requireAuth);

async function getOwnedMealId(userId: string, mealId: number): Promise<boolean> {
  const [meal] = await db
    .select({ id: mealsTable.id })
    .from(mealsTable)
    .where(and(eq(mealsTable.id, mealId), eq(mealsTable.userId, userId)));
  return !!meal;
}

router.get("/shopping/state", async (req, res): Promise<void> => {
  const myMeals = await db
    .select({ id: mealsTable.id })
    .from(mealsTable)
    .where(eq(mealsTable.userId, req.userId!));
  const ids = myMeals.map((m) => m.id);
  if (ids.length === 0) {
    res.json(GetShoppingStateResponse.parse([]));
    return;
  }
  const rows = await db
    .select()
    .from(shoppingChecksTable)
    .where(inArray(shoppingChecksTable.mealId, ids));
  res.json(
    GetShoppingStateResponse.parse(
      rows.map((r) => ({
        mealId: r.mealId,
        ingredient: r.ingredient,
        checked: r.checked,
        updatedAt: r.updatedAt.toISOString(),
      })),
    ),
  );
});

router.post("/shopping/state", async (req, res): Promise<void> => {
  const parsed = SetShoppingItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { mealId, ingredient, checked } = parsed.data;

  const owned = await getOwnedMealId(req.userId!, mealId);
  if (!owned) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }

  await db
    .insert(shoppingChecksTable)
    .values({ mealId, ingredient, checked })
    .onConflictDoUpdate({
      target: [shoppingChecksTable.mealId, shoppingChecksTable.ingredient],
      set: { checked, updatedAt: new Date() },
    });

  const [row] = await db
    .select()
    .from(shoppingChecksTable)
    .where(
      and(
        eq(shoppingChecksTable.mealId, mealId),
        eq(shoppingChecksTable.ingredient, ingredient),
      ),
    );

  res.json(
    SetShoppingItemResponse.parse({
      mealId: row!.mealId,
      ingredient: row!.ingredient,
      checked: row!.checked,
      updatedAt: row!.updatedAt.toISOString(),
    }),
  );
});

export default router;
