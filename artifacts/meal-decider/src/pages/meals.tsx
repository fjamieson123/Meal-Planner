import { useLocation } from "wouter";
import {
  useListMeals,
  useGetMealStats,
  useDeleteMeal,
  useSetMealHidden,
  useCreateMealShare,
  getListMealsQueryKey,
  getGetMealStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Edit2,
  Trash2,
  Loader2,
  UtensilsCrossed,
  Eye,
  EyeOff,
  Share2,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";

function buildShareUrl(code: string): string {
  if (typeof window === "undefined") return `/share/${code}`;
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${window.location.origin}${base}/share/${code}`;
}

export default function MealsPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: meals, isLoading: mealsLoading } = useListMeals();
  const { data: stats, isLoading: statsLoading } = useGetMealStats();

  const deleteMealMutation = useDeleteMeal();
  const hideMutation = useSetMealHidden();
  const shareMutation = useCreateMealShare();

  const [mealToDelete, setMealToDelete] = useState<number | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareMealName, setShareMealName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Sort: visible first, then hidden at bottom
  const sortedMeals = useMemo(() => {
    if (!meals) return [];
    return [...meals].sort((a, b) => {
      if (a.isHidden !== b.isHidden) return a.isHidden ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
  }, [meals]);

  const handleDelete = () => {
    if (mealToDelete === null) return;
    deleteMealMutation.mutate(
      { id: mealToDelete },
      {
        onSuccess: () => {
          toast.success("Meal deleted");
          queryClient.invalidateQueries({ queryKey: getListMealsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMealStatsQueryKey() });
          setMealToDelete(null);
        },
        onError: () => {
          toast.error("Failed to delete meal");
          setMealToDelete(null);
        },
      },
    );
  };

  const handleToggleHidden = (id: number, isHidden: boolean) => {
    hideMutation.mutate(
      { id, data: { isHidden: !isHidden } },
      {
        onSuccess: () => {
          toast.success(!isHidden ? "Hidden from planner" : "Re-included in planner");
          queryClient.invalidateQueries({ queryKey: getListMealsQueryKey() });
        },
        onError: () => toast.error("Could not update meal"),
      },
    );
  };

  const handleShare = (id: number, name: string) => {
    shareMutation.mutate(
      { id },
      {
        onSuccess: (data) => {
          // Prefer client-built URL so the base path is correct, but fall back
          // to whatever the server returned.
          const url = buildShareUrl(data.code) || data.url;
          setShareUrl(url);
          setShareMealName(name);
          setCopied(false);
        },
        onError: () => toast.error("Could not create share link"),
      },
    );
  };

  const copyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy — long-press to copy manually");
    }
  };

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 flex items-center justify-between sm:rounded-t-2xl sm:bg-card/80">
        <div>
          <h1 className="text-2xl font-bold font-serif text-primary">Meals</h1>
          <p className="text-sm text-muted-foreground">Your recipe collection</p>
        </div>
        <Button size="icon" onClick={() => setLocation("/meals/new")} className="rounded-full shadow-md">
          <Plus className="h-5 w-5" />
        </Button>
      </header>

      <div className="p-4 space-y-6 overflow-y-auto">
        {statsLoading ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : stats ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="bg-primary/5 border-primary/10">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold text-primary">{stats.total}</div>
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total</div>
              </CardContent>
            </Card>
            <Card className="bg-secondary/5 border-secondary/10">
              <CardContent className="p-3 text-center">
                <div className="text-2xl font-bold text-secondary">{stats.leftoverFriendlyCount}</div>
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Leftover Friendly</div>
              </CardContent>
            </Card>
            {stats.byMealType.map((mt) => (
              <Card key={mt.mealType} className="bg-card">
                <CardContent className="p-3 text-center">
                  <div className="text-2xl font-bold">{mt.count}</div>
                  <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{mt.mealType}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : null}

        {mealsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        ) : meals?.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
            <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center">
              <UtensilsCrossed className="h-10 w-10 text-primary" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-serif font-semibold">No meals yet</h3>
              <p className="text-muted-foreground max-w-xs">
                Add your first recipe to start building your collection.
              </p>
            </div>
            <Button onClick={() => setLocation("/meals/new")} className="rounded-full mt-4">
              <Plus className="mr-2 h-4 w-4" /> Create your first meal
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {sortedMeals.map((meal) => (
              <Card
                key={meal.id}
                className={`overflow-hidden transition-all hover:shadow-md hover:border-primary/20 group ${
                  meal.isHidden ? "opacity-60" : ""
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-2 gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-lg leading-tight group-hover:text-primary transition-colors">
                        {meal.name}
                      </h3>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {meal.isHidden && (
                          <Badge variant="outline" className="bg-muted text-muted-foreground text-xs gap-1">
                            <EyeOff className="h-3 w-3" />
                            Hidden
                          </Badge>
                        )}
                        <Badge variant="secondary" className="bg-secondary/15 text-secondary hover:bg-secondary/25 text-xs">
                          {meal.proteinType}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {meal.mealType}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          Serves {meal.servings}
                        </Badge>
                        {meal.isLeftoverFriendly && (
                          <Badge variant="outline" className="border-accent text-accent-foreground text-xs bg-accent/10">
                            Great for leftovers
                          </Badge>
                        )}
                      </div>
                      {(meal.tags ?? []).length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {meal.tags!.map((t) => (
                            <Badge
                              key={t}
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 bg-primary/5 border-primary/20 text-primary"
                            >
                              {t}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-center mt-4">
                    <p className="text-sm text-muted-foreground line-clamp-1">
                      {meal.ingredients.length} ingredients
                    </p>
                    <div className="flex space-x-0.5 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-primary"
                        onClick={() => handleShare(meal.id, meal.name)}
                        disabled={shareMutation.isPending}
                        aria-label="Share recipe"
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => handleToggleHidden(meal.id, meal.isHidden)}
                        disabled={hideMutation.isPending}
                        aria-label={meal.isHidden ? "Show in planner" : "Hide from planner"}
                      >
                        {meal.isHidden ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <EyeOff className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-primary"
                        onClick={() => setLocation(`/meals/${meal.id}/edit`)}
                        aria-label="Edit recipe"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setMealToDelete(meal.id)}
                            aria-label="Delete recipe"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete this meal?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently remove "{meal.name}" from your collection.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel onClick={() => setMealToDelete(null)}>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={shareUrl !== null} onOpenChange={(open) => { if (!open) setShareUrl(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Share "{shareMealName}"</DialogTitle>
            <DialogDescription>
              Anyone with this link who signs into MealDecider can add the recipe to their own
              collection.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input value={shareUrl ?? ""} readOnly className="text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button onClick={copyShareUrl} className="shrink-0">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShareUrl(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
