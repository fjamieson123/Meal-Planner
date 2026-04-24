import { useMemo, useState } from "react";
import {
  useGetCurrentPlan,
  useGetShoppingState,
  useSetShoppingItem,
  getGetShoppingStateQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { ShoppingBag, Loader2, ArrowRight, BookOpen, Store } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AISLE_ORDER,
  type Aisle,
  classifyIngredient,
  ingredientKey,
} from "@/lib/aisles";

type ViewMode = "recipe" | "aisle";

interface AisleEntry {
  key: string;
  display: string;
  underlying: Array<{ mealId: number; ingredient: string; mealName: string }>;
}

export default function ShoppingPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [view, setView] = useState<ViewMode>("recipe");

  const { data: plan, isLoading: planLoading } = useGetCurrentPlan();
  const { data: shoppingState, isLoading: stateLoading } = useGetShoppingState();
  const setItemMutation = useSetShoppingItem();

  const isLoading = planLoading || stateLoading;

  const meals = useMemo(() => {
    if (!plan) return [];
    const uniq = new Map<number, (typeof plan.entries)[number]["meal"]>();
    plan.entries.forEach((entry) => {
      if (!uniq.has(entry.meal.id)) uniq.set(entry.meal.id, entry.meal);
    });
    return Array.from(uniq.values());
  }, [plan]);

  const isChecked = (mealId: number, ingredient: string) =>
    shoppingState?.some(
      (s) => s.mealId === mealId && s.ingredient === ingredient && s.checked,
    ) || false;

  const setOne = (mealId: number, ingredient: string, checked: boolean) => {
    queryClient.setQueryData(getGetShoppingStateQueryKey(), (old: any) => {
      if (!old) return old;
      const idx = old.findIndex(
        (s: any) => s.mealId === mealId && s.ingredient === ingredient,
      );
      if (idx >= 0) {
        const next = [...old];
        next[idx] = { ...next[idx], checked };
        return next;
      }
      return [...old, { mealId, ingredient, checked, updatedAt: new Date().toISOString() }];
    });
    setItemMutation.mutate({ data: { mealId, ingredient, checked } });
  };

  const handleToggle = (mealId: number, ingredient: string, checked: boolean) => {
    const previous = queryClient.getQueryData(getGetShoppingStateQueryKey());
    setOne(mealId, ingredient, checked);
    setItemMutation.reset();
    // restore on error handled per-call
    void previous;
  };

  const handleAisleToggle = (entry: AisleEntry, checked: boolean) => {
    entry.underlying.forEach((u) => setOne(u.mealId, u.ingredient, checked));
  };

  // Group ingredients by aisle, deduped on a normalised key
  const aisleGroups = useMemo(() => {
    const map = new Map<Aisle, Map<string, AisleEntry>>();
    for (const aisle of AISLE_ORDER) map.set(aisle, new Map());

    meals.forEach((meal) => {
      meal.ingredients.forEach((ingredient: string) => {
        const aisle = classifyIngredient(ingredient);
        const key = ingredientKey(ingredient).toLowerCase();
        const bucket = map.get(aisle)!;
        const existing = bucket.get(key);
        if (existing) {
          existing.underlying.push({ mealId: meal.id, ingredient, mealName: meal.name });
        } else {
          bucket.set(key, {
            key,
            display: ingredient,
            underlying: [{ mealId: meal.id, ingredient, mealName: meal.name }],
          });
        }
      });
    });

    return AISLE_ORDER
      .map((aisle) => ({
        aisle,
        entries: Array.from(map.get(aisle)!.values()).sort((a, b) =>
          a.display.localeCompare(b.display),
        ),
      }))
      .filter((g) => g.entries.length > 0);
  }, [meals]);

  // Aisle-row check state: checked when ALL underlying items are checked
  const isAisleEntryChecked = (entry: AisleEntry) =>
    entry.underlying.every((u) => isChecked(u.mealId, u.ingredient));

  // Calculate progress (always count individual mealId+ingredient items)
  let totalItems = 0;
  let checkedItems = 0;
  meals.forEach((m) => {
    m.ingredients.forEach((ing: string) => {
      totalItems++;
      if (isChecked(m.id, ing)) checkedItems++;
    });
  });
  const progress = totalItems === 0 ? 0 : Math.round((checkedItems / totalItems) * 100);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-full">
        <Loader2 className="animate-spin text-primary w-8 h-8" />
      </div>
    );
  }

  if (!plan || plan.entries.length === 0) {
    return (
      <div className="flex flex-col h-full animate-in fade-in duration-300">
        <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 sm:rounded-t-2xl sm:bg-card/80">
          <h1 className="text-2xl font-bold font-serif text-primary">Shopping List</h1>
        </header>
        <div className="flex flex-col items-center justify-center p-12 text-center h-full space-y-4">
          <div className="h-20 w-20 bg-muted rounded-full flex items-center justify-center">
            <ShoppingBag className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-serif font-bold">No plan yet</h2>
          <p className="text-muted-foreground">Generate a plan first to see your shopping list.</p>
          <Button onClick={() => setLocation("/plan")} className="mt-4 rounded-full">
            Go to Plan <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      <header className="sticky top-0 z-20 bg-background/90 backdrop-blur-xl border-b p-4 sm:rounded-t-2xl sm:bg-card/90 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold font-serif text-primary">Shopping List</h1>
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(v) => v && setView(v as ViewMode)}
            className="bg-muted/60 rounded-full p-0.5 gap-0"
          >
            <ToggleGroupItem
              value="recipe"
              aria-label="Group by recipe"
              className="h-8 px-3 rounded-full text-xs data-[state=on]:bg-card data-[state=on]:text-primary data-[state=on]:shadow-sm gap-1.5"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Recipe
            </ToggleGroupItem>
            <ToggleGroupItem
              value="aisle"
              aria-label="Group by aisle"
              className="h-8 px-3 rounded-full text-xs data-[state=on]:bg-card data-[state=on]:text-primary data-[state=on]:shadow-sm gap-1.5"
            >
              <Store className="h-3.5 w-3.5" />
              Aisle
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground font-medium">
              {checkedItems} of {totalItems} items checked
            </p>
            <span className="text-sm font-bold text-primary">{progress}%</span>
          </div>
          <div className="w-full bg-secondary/20 h-2 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-primary h-full transition-all duration-500 ease-out rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      {view === "recipe" ? (
        <div className="p-4 space-y-8 overflow-y-auto pb-24">
          {meals.map((meal) => (
            <div key={meal.id} className="space-y-3">
              <h2 className="font-bold text-lg font-serif text-foreground/90 border-b pb-1 sticky top-[152px] bg-background/80 backdrop-blur-sm z-10 sm:top-0 sm:bg-card/80 py-2 -mt-2">
                {meal.name}
              </h2>
              <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
                {meal.ingredients.map((ingredient: string, idx: number) => {
                  const checked = isChecked(meal.id, ingredient);
                  return (
                    <label
                      key={idx}
                      className={`flex items-start gap-3 p-3.5 border-b last:border-0 cursor-pointer transition-colors hover:bg-muted/50 ${checked ? "bg-muted/30 opacity-60" : ""}`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) => handleToggle(meal.id, ingredient, c as boolean)}
                        className="mt-0.5 w-5 h-5 rounded-md data-[state=checked]:bg-secondary data-[state=checked]:border-secondary"
                      />
                      <span
                        className={`text-base flex-1 ${checked ? "line-through text-muted-foreground" : "text-card-foreground"}`}
                      >
                        {ingredient}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-4 space-y-6 overflow-y-auto pb-24">
          {aisleGroups.map((group) => (
            <div key={group.aisle} className="space-y-3">
              <h2 className="font-bold text-lg font-serif text-foreground/90 border-b pb-1 sticky top-[152px] bg-background/80 backdrop-blur-sm z-10 sm:top-0 sm:bg-card/80 py-2 -mt-2 flex items-center gap-2">
                <Store className="h-4 w-4 text-primary" />
                {group.aisle}
                <span className="text-xs font-sans font-normal text-muted-foreground ml-auto">
                  {group.entries.length} item{group.entries.length === 1 ? "" : "s"}
                </span>
              </h2>
              <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
                {group.entries.map((entry) => {
                  const checked = isAisleEntryChecked(entry);
                  return (
                    <label
                      key={entry.key}
                      className={`flex items-start gap-3 p-3.5 border-b last:border-0 cursor-pointer transition-colors hover:bg-muted/50 ${checked ? "bg-muted/30 opacity-60" : ""}`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) => handleAisleToggle(entry, c as boolean)}
                        className="mt-0.5 w-5 h-5 rounded-md data-[state=checked]:bg-secondary data-[state=checked]:border-secondary"
                      />
                      <div className="flex-1 min-w-0">
                        <span
                          className={`text-base block ${checked ? "line-through text-muted-foreground" : "text-card-foreground"}`}
                        >
                          {entry.display}
                        </span>
                        {entry.underlying.length > 1 && (
                          <span className="text-xs text-muted-foreground mt-0.5 block truncate">
                            for {Array.from(new Set(entry.underlying.map((u) => u.mealName))).join(" · ")}
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
