import type { Meal } from "@workspace/db";

export interface GenerationOptions {
  pool: Meal[];
  lunchCount: number;
  dinnerCount: number;
  householdSize: number;
  proteinLimits?: Record<string, number>;
  defaultMaxPerProtein?: number;
}

export interface GeneratedEntry {
  meal: Meal;
  plannedType: "Lunch" | "Dinner";
  isLeftover: boolean;
}

export interface GenerationResult {
  entries: GeneratedEntry[];
  constraintsRelaxed: boolean;
  message: string | null;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function maxFor(
  protein: string,
  proteinLimits: Record<string, number>,
  defaultMax: number,
): number {
  const v = proteinLimits[protein];
  return typeof v === "number" && v >= 0 ? v : defaultMax;
}

function attempt(
  pool: Meal[],
  target: number,
  allowDuplicates: boolean,
  enforceProtein: boolean,
  proteinLimits: Record<string, number>,
  defaultMax: number,
): Meal[] | null {
  const shuffled = shuffle(pool);
  const selected: Meal[] = [];
  const proteinCount: Record<string, number> = {};
  const usedIds = new Set<number>();

  for (const meal of shuffled) {
    if (selected.length >= target) break;
    if (!allowDuplicates && usedIds.has(meal.id)) continue;
    if (
      enforceProtein &&
      (proteinCount[meal.proteinType] ?? 0) >=
        maxFor(meal.proteinType, proteinLimits, defaultMax)
    )
      continue;
    selected.push(meal);
    proteinCount[meal.proteinType] = (proteinCount[meal.proteinType] ?? 0) + 1;
    usedIds.add(meal.id);
  }
  return selected.length === target ? selected : null;
}

function forceFill(pool: Meal[], target: number): Meal[] {
  if (pool.length === 0) return [];
  const shuffled = shuffle(pool);
  const result: Meal[] = [];
  let i = 0;
  while (result.length < target) {
    result.push(shuffled[i % shuffled.length]!);
    i++;
  }
  return result;
}

function selectMeals(
  pool: Meal[],
  count: number,
  proteinLimits: Record<string, number>,
  defaultMax: number,
): { meals: Meal[]; relaxed: boolean } {
  if (count <= 0) return { meals: [], relaxed: false };
  if (pool.length === 0) return { meals: [], relaxed: true };
  const strict = attempt(pool, count, false, true, proteinLimits, defaultMax);
  if (strict) return { meals: strict, relaxed: false };
  const dup = attempt(pool, count, true, true, proteinLimits, defaultMax);
  if (dup) return { meals: dup, relaxed: true };
  return { meals: forceFill(pool, count), relaxed: true };
}

export function generatePlan(opts: GenerationOptions): GenerationResult {
  const { pool, lunchCount, dinnerCount } = opts;
  const householdSize = Math.max(1, opts.householdSize);
  const proteinLimits = opts.proteinLimits ?? {};
  const defaultMax = opts.defaultMaxPerProtein ?? 3;

  if (pool.length === 0) {
    return {
      entries: [],
      constraintsRelaxed: false,
      message: "No meals available. Add some meals first.",
    };
  }

  const dinnerPool = pool.filter((m) => m.mealType === "Dinner" || m.mealType === "Both");
  const lunchPool = pool.filter((m) => m.mealType === "Lunch" || m.mealType === "Both");
  const effectiveDinnerPool = dinnerPool.length === 0 ? pool : dinnerPool;
  const effectiveLunchPool = lunchPool.length === 0 ? pool : lunchPool;

  let constraintsRelaxed = false;
  const notices: string[] = [];

  const dinners = selectMeals(effectiveDinnerPool, dinnerCount, proteinLimits, defaultMax);
  if (dinners.relaxed) constraintsRelaxed = true;
  if (dinnerPool.length === 0 && dinnerCount > 0) {
    notices.push("No meals tagged as Dinner — using full list.");
  }

  const leftoverEntries: Meal[] = [];
  for (const meal of dinners.meals) {
    if (!meal.isLeftoverFriendly) continue;
    const leftoverPortions = Math.max(0, (meal.servings ?? householdSize) - householdSize);
    const lunchesFromThisMeal = Math.floor(leftoverPortions / householdSize);
    for (let i = 0; i < lunchesFromThisMeal; i++) {
      if (leftoverEntries.length >= lunchCount) break;
      leftoverEntries.push(meal);
    }
    if (leftoverEntries.length >= lunchCount) break;
  }
  const remainingLunchCount = Math.max(0, lunchCount - leftoverEntries.length);

  const usedIds = new Set(dinners.meals.map((m) => m.id));
  const preferredLunchPool = effectiveLunchPool.filter((m) => !usedIds.has(m.id));
  const poolForLunches =
    preferredLunchPool.length >= remainingLunchCount ? preferredLunchPool : effectiveLunchPool;

  const lunches = selectMeals(poolForLunches, remainingLunchCount, proteinLimits, defaultMax);
  if (lunches.relaxed) constraintsRelaxed = true;
  if (lunchPool.length === 0 && lunchCount > 0) {
    notices.push("No meals tagged as Lunch — using full list.");
  }

  const entries: GeneratedEntry[] = [];
  for (const meal of dinners.meals) {
    entries.push({ meal, plannedType: "Dinner", isLeftover: false });
  }
  for (const meal of leftoverEntries) {
    entries.push({ meal, plannedType: "Lunch", isLeftover: true });
  }
  for (const meal of lunches.meals) {
    entries.push({ meal, plannedType: "Lunch", isLeftover: false });
  }

  return {
    entries,
    constraintsRelaxed,
    message: notices.length === 0 ? null : notices.join(" "),
  };
}
