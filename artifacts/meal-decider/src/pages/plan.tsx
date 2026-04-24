import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useGeneratePlan,
  useGetCurrentPlan,
  useClearCurrentPlan,
  useListMealTags,
  getGetCurrentPlanQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  CalendarDays,
  Share2,
  ShoppingBag,
  Info,
  Trash2,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function PlanPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const [dinnerCount, setDinnerCount] = useState(5);
  const [lunchCount, setLunchCount] = useState(5);
  const [householdSize, setHouseholdSize] = useState(2);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [includeHidden, setIncludeHidden] = useState(false);

  const { data: currentPlan, isLoading: planLoading } = useGetCurrentPlan();
  const { data: availableTags } = useListMealTags();
  const generatePlanMutation = useGeneratePlan();
  const clearPlanMutation = useClearCurrentPlan();

  useEffect(() => {
    if (currentPlan) {
      const dinners = currentPlan.entries.filter(e => e.plannedType === "Dinner").length;
      const lunches = currentPlan.entries.filter(e => e.plannedType === "Lunch").length;
      if (dinners > 0) setDinnerCount(dinners);
      if (lunches > 0) setLunchCount(lunches);
    }
  }, [currentPlan]);

  const toggleTag = (t: string) => {
    setSelectedTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleGenerate = () => {
    if (dinnerCount === 0 && lunchCount === 0) {
      toast.error("Please select at least 1 meal to plan");
      return;
    }

    generatePlanMutation.mutate(
      {
        data: {
          dinnerCount,
          lunchCount,
          householdSize,
          tags: selectedTags.length > 0 ? selectedTags : undefined,
          includeHidden,
        },
      },
      {
        onSuccess: () => {
          toast.success("Plan generated!");
          queryClient.invalidateQueries({ queryKey: getGetCurrentPlanQueryKey() });
        },
        onError: (err: any) => {
          toast.error(err.message || "Failed to generate plan");
        },
      }
    );
  };

  const handleClear = () => {
    clearPlanMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success("Plan cleared");
        queryClient.invalidateQueries({ queryKey: getGetCurrentPlanQueryKey() });
      },
    });
  };

  const handleShare = async () => {
    if (!currentPlan) return;

    let text = "Meal Plan\n\n";

    const dinners = currentPlan.entries.filter(e => e.plannedType === "Dinner");
    if (dinners.length > 0) {
      text += "DINNERS:\n";
      dinners.forEach((e, i) => {
        text += `${i + 1}. ${e.meal.name}\n`;
      });
      text += "\n";
    }

    const lunches = currentPlan.entries.filter(e => e.plannedType === "Lunch");
    if (lunches.length > 0) {
      text += "LUNCHES:\n";
      lunches.forEach((e, i) => {
        text += `${i + 1}. ${e.meal.name} ${e.isLeftover ? "(Leftovers)" : ""}\n`;
      });
    }

    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard!");
    } catch (err) {
      toast.error("Failed to copy");
    }
  };

  const Stepper = ({ label, value, onChange, min, max }: any) => (
    <div className="flex items-center justify-between p-4 border rounded-xl bg-card shadow-sm">
      <span className="font-medium text-lg font-serif">{label}</span>
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 rounded-full bg-background"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
        >
          -
        </Button>
        <span className="text-xl font-bold w-6 text-center">{value}</span>
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 rounded-full bg-background text-primary border-primary/20 hover:bg-primary/10 hover:text-primary"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
        >
          +
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 sm:rounded-t-2xl sm:bg-card/80">
        <h1 className="text-2xl font-bold font-serif text-primary">Meal Plan</h1>
        <p className="text-sm text-muted-foreground">Decide what's for dinner</p>
      </header>

      <div className="p-4 space-y-6 overflow-y-auto pb-24">
        <div className="space-y-4">
          <Stepper label="Household" value={householdSize} onChange={setHouseholdSize} min={1} max={12} />
          <Stepper label="Dinners" value={dinnerCount} onChange={setDinnerCount} min={0} max={14} />
          <Stepper label="Lunches" value={lunchCount} onChange={setLunchCount} min={0} max={14} />
          <p className="text-xs text-muted-foreground px-2">
            Lunches are filled first from leftovers when a dinner serves more people than your household.
          </p>

          {(availableTags?.length ?? 0) > 0 && (
            <div className="space-y-3 p-4 border rounded-xl bg-card shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-primary" />
                  <span className="font-medium font-serif">Pick from groups</span>
                </div>
                {selectedTags.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={() => setSelectedTags([])}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableTags!.map((t) => {
                  const active = selectedTags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTag(t)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-input hover:border-primary/30"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                {selectedTags.length === 0
                  ? "Using all of your meals."
                  : `Only meals with: ${selectedTags.join(", ")}`}
              </p>
            </div>
          )}

          <div className="flex flex-row items-center justify-between rounded-xl border p-4 shadow-sm bg-card">
            <div className="space-y-0.5">
              <span className="font-medium">Include hidden meals</span>
              <p className="text-xs text-muted-foreground">
                Off by default. Turn on to override the hide flag for this plan.
              </p>
            </div>
            <Switch checked={includeHidden} onCheckedChange={setIncludeHidden} />
          </div>

          <Button
            className="w-full py-6 text-lg rounded-xl shadow-md mt-4"
            onClick={handleGenerate}
            disabled={generatePlanMutation.isPending}
          >
            {generatePlanMutation.isPending ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Generating...</>
            ) : currentPlan ? (
              <><CalendarDays className="mr-2 h-5 w-5" /> Re-roll plan</>
            ) : (
              <><CalendarDays className="mr-2 h-5 w-5" /> Generate Plan</>
            )}
          </Button>
        </div>

        {planLoading ? (
          <div className="flex justify-center p-12"><Loader2 className="animate-spin text-primary w-8 h-8" /></div>
        ) : currentPlan && (
          <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
            {currentPlan.constraintsRelaxed && (
              <Alert className="bg-accent/10 border-accent/20 text-accent-foreground">
                <Info className="h-4 w-4 text-accent" />
                <AlertDescription>
                  {currentPlan.message || "We had to relax some constraints (like repeating proteins) to fulfill your request based on your available meals."}
                </AlertDescription>
              </Alert>
            )}

            {/* Dinners */}
            {currentPlan.entries.filter(e => e.plannedType === "Dinner").length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-serif font-bold text-foreground border-b pb-2">Dinners</h3>
                <div className="space-y-2">
                  {currentPlan.entries.filter(e => e.plannedType === "Dinner").map((entry, idx) => (
                    <Card key={entry.id} className="border shadow-sm">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
                          {idx + 1}
                        </div>
                        <div>
                          <p className="font-semibold">{entry.meal.name}</p>
                          <p className="text-xs text-muted-foreground">{entry.meal.proteinType}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Lunches */}
            {currentPlan.entries.filter(e => e.plannedType === "Lunch").length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-serif font-bold text-foreground border-b pb-2">Lunches</h3>
                <div className="space-y-2">
                  {currentPlan.entries.filter(e => e.plannedType === "Lunch").map((entry, idx) => (
                    <Card key={entry.id} className="border shadow-sm bg-secondary/5 border-secondary/10">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-secondary/20 text-secondary-foreground flex items-center justify-center font-bold shrink-0">
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-secondary-foreground">{entry.meal.name}</p>
                        </div>
                        {entry.isLeftover && (
                          <Badge variant="outline" className="bg-background text-xs whitespace-nowrap">Leftovers</Badge>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-4 border-t">
              <Button variant="outline" onClick={handleShare} className="w-full border-primary/20 text-primary hover:bg-primary/5">
                <Share2 className="mr-2 h-4 w-4" /> Share
              </Button>
              <Button onClick={() => setLocation("/shopping")} className="w-full">
                <ShoppingBag className="mr-2 h-4 w-4" /> Shop List
              </Button>
            </div>

            <div className="flex justify-center">
              <Button variant="ghost" onClick={handleClear} className="text-muted-foreground hover:text-destructive text-sm mt-4">
                <Trash2 className="mr-2 h-3 w-3" /> Start Over
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
