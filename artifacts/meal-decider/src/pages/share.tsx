import { useLocation } from "wouter";
import {
  useGetMealShare,
  useAcceptMealShare,
  getListMealsQueryKey,
  getGetMealStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Check, ArrowLeft, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

export default function SharePage({ code }: { code: string }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useGetMealShare(code);
  const acceptMutation = useAcceptMealShare();

  const handleAccept = () => {
    acceptMutation.mutate(
      { code },
      {
        onSuccess: () => {
          toast.success("Recipe added to your collection");
          queryClient.invalidateQueries({ queryKey: getListMealsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMealStatsQueryKey() });
          setLocation("/");
        },
        onError: () => {
          toast.error("Could not add this recipe");
        },
      },
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-full p-12">
        <Loader2 className="animate-spin text-primary w-8 h-8" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col h-full">
        <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 flex items-center gap-4 sm:rounded-t-2xl sm:bg-card/80">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/")} className="-ml-2">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-bold font-serif text-primary">Shared recipe</h1>
        </header>
        <div className="flex flex-col items-center justify-center p-12 text-center space-y-3 h-full">
          <div className="h-20 w-20 bg-muted rounded-full flex items-center justify-center">
            <UtensilsCrossed className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-serif font-bold">This link no longer works</h2>
          <p className="text-muted-foreground max-w-xs">
            The recipe may have been removed by the person who shared it.
          </p>
          <Button onClick={() => setLocation("/")} className="rounded-full mt-4">
            Back to your meals
          </Button>
        </div>
      </div>
    );
  }

  const meal = data.meal;

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 flex items-center gap-4 sm:rounded-t-2xl sm:bg-card/80">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/")} className="-ml-2">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-xl font-bold font-serif text-primary">Shared recipe</h1>
          <p className="text-xs text-muted-foreground">Someone shared this with you</p>
        </div>
      </header>

      <div className="p-4 space-y-5 overflow-y-auto pb-32">
        <Card className="border shadow-sm">
          <CardContent className="p-5 space-y-4">
            <div>
              <h2 className="text-2xl font-serif font-bold text-foreground leading-tight">
                {meal.name}
              </h2>
              <div className="flex flex-wrap gap-1.5 mt-3">
                <Badge variant="secondary" className="bg-secondary/15 text-secondary text-xs">
                  {meal.proteinType}
                </Badge>
                <Badge variant="outline" className="text-xs">{meal.mealType}</Badge>
                <Badge variant="outline" className="text-xs">Serves {meal.servings}</Badge>
                {meal.isLeftoverFriendly && (
                  <Badge variant="outline" className="border-accent text-accent-foreground text-xs bg-accent/10">
                    Great for leftovers
                  </Badge>
                )}
                {(meal.tags ?? []).map((t) => (
                  <Badge key={t} variant="outline" className="text-xs bg-primary/5 border-primary/20 text-primary">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>

            {meal.ingredients.length > 0 && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Ingredients
                </h3>
                <ul className="text-sm space-y-1 list-disc list-inside text-foreground/90">
                  {meal.ingredients.map((ing, i) => (
                    <li key={i}>{ing}</li>
                  ))}
                </ul>
              </div>
            )}

            {meal.recipeText && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Method
                </h3>
                <p className="text-sm text-foreground/90 whitespace-pre-line">{meal.recipeText}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {data.alreadyOwned && (
          <p className="text-sm text-muted-foreground text-center px-4">
            You already have a recipe with this name. Adding it again will create a separate copy.
          </p>
        )}

        <Button
          className="w-full py-6 text-lg rounded-xl shadow-md"
          onClick={handleAccept}
          disabled={acceptMutation.isPending}
        >
          {acceptMutation.isPending ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <Check className="mr-2 h-5 w-5" />
          )}
          Add to my meals
        </Button>
      </div>
    </div>
  );
}
