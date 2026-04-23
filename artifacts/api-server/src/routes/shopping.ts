import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, shoppingChecksTable } from "@workspace/db";
import {
  GetShoppingStateResponse,
  SetShoppingItemBody,
  SetShoppingItemResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/shopping/state", async (_req, res): Promise<void> => {
  const rows = await db.select().from(shoppingChecksTable);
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
