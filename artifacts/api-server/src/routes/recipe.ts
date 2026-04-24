import { Router, type IRouter } from "express";
import { ExtractRecipeBody, ExtractRecipeResponse } from "@workspace/api-zod";
import { extractRecipeFromUrl } from "../lib/recipeExtractor";

const router: IRouter = Router();

router.post("/recipe/extract", async (req, res): Promise<void> => {
  const parsed = ExtractRecipeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const result = await extractRecipeFromUrl(parsed.data.url);
    res.json(
      ExtractRecipeResponse.parse({
        name: result.name,
        proteinGuess: result.proteinGuess,
        servings: result.servings,
        ingredients: result.ingredients,
        method: result.method,
      }),
    );
  } catch (err) {
    req.log.warn({ err }, "Failed to extract recipe");
    res.status(400).json({
      error: err instanceof Error ? err.message : "Unable to extract recipe",
    });
  }
});

export default router;
