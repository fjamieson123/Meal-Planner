import { Router, type IRouter } from "express";
import { randomBytes } from "crypto";
import { and, eq } from "drizzle-orm";
import { db, mealsTable, mealSharesTable } from "@workspace/db";
import {
  CreateMealShareParams,
  GetMealShareParams,
  GetMealShareResponse,
  AcceptMealShareParams,
  GetMealResponse,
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

function generateShareCode(): string {
  // 12 url-safe chars, ~72 bits entropy
  return randomBytes(9).toString("base64url");
}

router.post("/meals/:id/share", async (req, res): Promise<void> => {
  const params = CreateMealShareParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  // Confirm the user owns this meal
  const [meal] = await db
    .select()
    .from(mealsTable)
    .where(and(eq(mealsTable.id, params.data.id), eq(mealsTable.userId, req.userId!)));
  if (!meal) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }

  // Reuse an existing share for this meal+user if there is one (so the link is stable)
  let code: string | null = null;
  const existing = await db
    .select()
    .from(mealSharesTable)
    .where(and(eq(mealSharesTable.mealId, meal.id), eq(mealSharesTable.fromUserId, req.userId!)))
    .limit(1);
  if (existing[0]) {
    code = existing[0].code;
  } else {
    code = generateShareCode();
    await db.insert(mealSharesTable).values({
      code,
      mealId: meal.id,
      fromUserId: req.userId!,
    });
  }

  const origin = req.get("origin") ?? `${req.protocol}://${req.get("host")}`;
  const url = `${origin}/share/${code}`;

  res.status(201).json({ code, url });
});

router.get("/shares/:code", async (req, res): Promise<void> => {
  const params = GetMealShareParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select({ share: mealSharesTable, meal: mealsTable })
    .from(mealSharesTable)
    .innerJoin(mealsTable, eq(mealSharesTable.mealId, mealsTable.id))
    .where(eq(mealSharesTable.code, params.data.code))
    .limit(1);
  if (!row) {
    res.status(404).json({ error: "Share not found" });
    return;
  }
  // Has the recipient already imported this same recipe (by name + sender)?
  const [own] = await db
    .select({ id: mealsTable.id })
    .from(mealsTable)
    .where(and(eq(mealsTable.userId, req.userId!), eq(mealsTable.name, row.meal.name)))
    .limit(1);
  res.json(
    GetMealShareResponse.parse({
      meal: serialize(row.meal),
      alreadyOwned: !!own,
    }),
  );
});

router.post("/shares/:code/accept", async (req, res): Promise<void> => {
  const params = AcceptMealShareParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select({ share: mealSharesTable, meal: mealsTable })
    .from(mealSharesTable)
    .innerJoin(mealsTable, eq(mealSharesTable.mealId, mealsTable.id))
    .where(eq(mealSharesTable.code, params.data.code))
    .limit(1);
  if (!row) {
    res.status(404).json({ error: "Share not found" });
    return;
  }

  const original = row.meal;
  const [copy] = await db
    .insert(mealsTable)
    .values({
      userId: req.userId!,
      name: original.name,
      proteinType: original.proteinType,
      notes: original.notes,
      recipeText: original.recipeText,
      recipeURL: original.recipeURL,
      ingredients: original.ingredients ?? [],
      mealType: original.mealType,
      isLeftoverFriendly: original.isLeftoverFriendly,
      isHidden: false,
      tags: original.tags ?? [],
      servings: original.servings,
    })
    .returning();

  res.status(201).json(GetMealResponse.parse(serialize(copy!)));
});

export default router;
