import {
  useGetCurrentPlan,
  useGetShoppingState,
  useSetShoppingItem,
  getGetShoppingStateQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { ShoppingBag, Loader2, ArrowRight } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

export default function ShoppingPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: plan, isLoading: planLoading } = useGetCurrentPlan();
  const { data: shoppingState, isLoading: stateLoading } = useGetShoppingState();
  const setItemMutation = useSetShoppingItem();

  const isLoading = planLoading || stateLoading;

  if (isLoading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="animate-spin text-primary w-8 h-8" /></div>;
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

  // Group by meal (deduped by ID)
  const uniqueMeals = new Map();
  plan.entries.forEach(entry => {
    // Only add if not leftover (leftovers use the same ingredients as the main meal)
    // Actually, we just need all unique meals to buy for.
    if (!uniqueMeals.has(entry.meal.id)) {
      uniqueMeals.set(entry.meal.id, entry.meal);
    }
  });

  const meals = Array.from(uniqueMeals.values());

  const isChecked = (mealId: number, ingredient: string) => {
    return shoppingState?.some(s => s.mealId === mealId && s.ingredient === ingredient && s.checked) || false;
  };

  const handleToggle = (mealId: number, ingredient: string, checked: boolean) => {
    // Optimistic update
    const previousState = queryClient.getQueryData(getGetShoppingStateQueryKey());
    
    queryClient.setQueryData(getGetShoppingStateQueryKey(), (old: any) => {
      if (!old) return old;
      const index = old.findIndex((s: any) => s.mealId === mealId && s.ingredient === ingredient);
      if (index >= 0) {
        const newArr = [...old];
        newArr[index] = { ...newArr[index], checked };
        return newArr;
      }
      return [...old, { mealId, ingredient, checked, updatedAt: new Date().toISOString() }];
    });

    setItemMutation.mutate(
      { data: { mealId, ingredient, checked } },
      {
        onError: () => {
          // Revert on error
          queryClient.setQueryData(getGetShoppingStateQueryKey(), previousState);
        }
      }
    );
  };

  // Calculate progress
  let totalItems = 0;
  let checkedItems = 0;
  
  meals.forEach(m => {
    m.ingredients.forEach((ing: string) => {
      totalItems++;
      if (isChecked(m.id, ing)) checkedItems++;
    });
  });

  const progress = totalItems === 0 ? 0 : Math.round((checkedItems / totalItems) * 100);

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      <header className="sticky top-0 z-20 bg-background/90 backdrop-blur-xl border-b p-4 sm:rounded-t-2xl sm:bg-card/90">
        <h1 className="text-2xl font-bold font-serif text-primary">Shopping List</h1>
        <div className="mt-2 flex items-center justify-between">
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
      </header>

      <div className="p-4 space-y-8 overflow-y-auto pb-24">
        {meals.map(meal => (
          <div key={meal.id} className="space-y-3">
            <h2 className="font-bold text-lg font-serif text-foreground/90 border-b pb-1 sticky top-[88px] bg-background/80 backdrop-blur-sm z-10 sm:top-0 sm:bg-card/80 py-2 -mt-2">
              {meal.name}
            </h2>
            <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
              {meal.ingredients.map((ingredient: string, idx: number) => {
                const checked = isChecked(meal.id, ingredient);
                return (
                  <label 
                    key={idx} 
                    className={`flex items-start gap-3 p-3.5 border-b last:border-0 cursor-pointer transition-colors hover:bg-muted/50 ${checked ? 'bg-muted/30 opacity-60' : ''}`}
                  >
                    <Checkbox 
                      checked={checked}
                      onCheckedChange={(c) => handleToggle(meal.id, ingredient, c as boolean)}
                      className="mt-0.5 w-5 h-5 rounded-md data-[state=checked]:bg-secondary data-[state=checked]:border-secondary"
                    />
                    <span className={`text-base flex-1 ${checked ? 'line-through text-muted-foreground' : 'text-card-foreground'}`}>
                      {ingredient}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}