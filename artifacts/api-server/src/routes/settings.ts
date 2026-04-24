import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userSettingsTable } from "@workspace/db";
import {
  GetUserSettingsResponse,
  UpdateUserSettingsBody,
  UpdateUserSettingsResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.use(requireAuth);

function sanitizeLimits(input: unknown): Record<string, number> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    const trimmed = key.trim();
    if (!trimmed || trimmed.length > 40) continue;
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const v = Math.max(0, Math.min(14, Math.round(value)));
    out[trimmed] = v;
  }
  return out;
}

async function loadOrCreate(userId: string) {
  const [existing] = await db
    .select()
    .from(userSettingsTable)
    .where(eq(userSettingsTable.userId, userId));
  if (existing) return existing;

  const [created] = await db
    .insert(userSettingsTable)
    .values({ userId })
    .returning();
  return created!;
}

function shape(s: { proteinLimits: Record<string, number>; defaultMaxPerProtein: number }) {
  return {
    proteinLimits: s.proteinLimits ?? {},
    defaultMaxPerProtein: s.defaultMaxPerProtein,
  };
}

router.get("/settings", async (req, res): Promise<void> => {
  const settings = await loadOrCreate(req.userId!);
  res.json(GetUserSettingsResponse.parse(shape(settings)));
});

router.patch("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateUserSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existing = await loadOrCreate(req.userId!);

  const next = {
    proteinLimits:
      parsed.data.proteinLimits !== undefined
        ? sanitizeLimits(parsed.data.proteinLimits)
        : existing.proteinLimits,
    defaultMaxPerProtein:
      parsed.data.defaultMaxPerProtein !== undefined
        ? Math.max(1, Math.min(14, Math.round(parsed.data.defaultMaxPerProtein)))
        : existing.defaultMaxPerProtein,
  };

  const [updated] = await db
    .update(userSettingsTable)
    .set(next)
    .where(eq(userSettingsTable.userId, req.userId!))
    .returning();

  res.json(UpdateUserSettingsResponse.parse(shape(updated!)));
});

export default router;
