import { useEffect, useMemo, useState } from "react";
import {
  useGetUserSettings,
  useUpdateUserSettings,
  useGetMealStats,
  getGetUserSettingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface ProteinRow {
  name: string;
  count: number;
  limit: number;
}

const MIN_LIMIT = 0;
const MAX_LIMIT = 14;

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading: settingsLoading } = useGetUserSettings();
  const { data: stats, isLoading: statsLoading } = useGetMealStats();
  const updateMutation = useUpdateUserSettings();

  const [defaultMax, setDefaultMax] = useState(3);
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [hydrated, setHydrated] = useState(false);

  // Hydrate state from server response (once loaded)
  useEffect(() => {
    if (!settings || hydrated) return;
    setDefaultMax(settings.defaultMaxPerProtein);
    setLimits({ ...(settings.proteinLimits ?? {}) });
    setHydrated(true);
  }, [settings, hydrated]);

  // Build the protein rows: include all proteins user has + any custom limits
  const rows: ProteinRow[] = useMemo(() => {
    const map = new Map<string, ProteinRow>();
    for (const p of stats?.byProtein ?? []) {
      map.set(p.proteinType, {
        name: p.proteinType,
        count: p.count,
        limit: limits[p.proteinType] ?? defaultMax,
      });
    }
    for (const name of Object.keys(limits)) {
      if (!map.has(name)) {
        map.set(name, { name, count: 0, limit: limits[name] ?? defaultMax });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [stats, limits, defaultMax]);

  const handleSave = () => {
    // Only persist overrides that differ from default; trim empty entries
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(limits)) {
      if (typeof v !== "number" || Number.isNaN(v)) continue;
      cleaned[k] = Math.max(MIN_LIMIT, Math.min(MAX_LIMIT, Math.round(v)));
    }
    updateMutation.mutate(
      {
        data: {
          proteinLimits: cleaned,
          defaultMaxPerProtein: defaultMax,
        },
      },
      {
        onSuccess: () => {
          toast.success("Settings saved");
          queryClient.invalidateQueries({ queryKey: getGetUserSettingsQueryKey() });
        },
        onError: () => toast.error("Failed to save settings"),
      },
    );
  };

  const setLimitFor = (name: string, value: number) => {
    setLimits((prev) => ({ ...prev, [name]: Math.max(MIN_LIMIT, Math.min(MAX_LIMIT, value)) }));
  };

  const resetLimit = (name: string) => {
    setLimits((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const isLoading = settingsLoading || statsLoading;

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-full p-12">
        <Loader2 className="animate-spin text-primary w-8 h-8" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 sm:rounded-t-2xl sm:bg-card/80">
        <h1 className="text-2xl font-bold font-serif text-primary">Settings</h1>
        <p className="text-sm text-muted-foreground">Customise how plans are generated</p>
      </header>

      <div className="p-4 space-y-6 overflow-y-auto pb-32">
        <section className="bg-card border rounded-2xl shadow-sm p-5 space-y-4">
          <div>
            <h2 className="font-serif font-bold text-lg text-foreground">Default protein limit</h2>
            <p className="text-sm text-muted-foreground">
              Maximum times any single protein can appear in a generated week.
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border p-4 bg-background">
            <span className="font-medium">Per week</span>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full"
                onClick={() => setDefaultMax((v) => Math.max(1, v - 1))}
                disabled={defaultMax <= 1}
              >
                -
              </Button>
              <span className="text-xl font-bold w-6 text-center">{defaultMax}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-full text-primary border-primary/20 hover:bg-primary/10"
                onClick={() => setDefaultMax((v) => Math.min(MAX_LIMIT, v + 1))}
                disabled={defaultMax >= MAX_LIMIT}
              >
                +
              </Button>
            </div>
          </div>
        </section>

        <section className="bg-card border rounded-2xl shadow-sm p-5 space-y-4">
          <div>
            <h2 className="font-serif font-bold text-lg text-foreground">Per-protein overrides</h2>
            <p className="text-sm text-muted-foreground">
              Set a different weekly cap for any specific protein. Set to 0 to skip a protein
              entirely.
            </p>
          </div>

          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground italic px-2">
              Add some meals first — your protein types will appear here.
            </p>
          ) : (
            <div className="divide-y border rounded-xl bg-background overflow-hidden">
              {rows.map((row) => {
                const overridden = limits[row.name] !== undefined;
                return (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-3 p-3 sm:p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{row.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.count} meal{row.count === 1 ? "" : "s"} ·{" "}
                        {overridden ? "Custom limit" : `Using default (${defaultMax})`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        onClick={() => setLimitFor(row.name, row.limit - 1)}
                        disabled={row.limit <= MIN_LIMIT}
                      >
                        -
                      </Button>
                      <span className="font-bold w-5 text-center">{row.limit}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full text-primary border-primary/20 hover:bg-primary/10"
                        onClick={() => setLimitFor(row.name, row.limit + 1)}
                        disabled={row.limit >= MAX_LIMIT}
                      >
                        +
                      </Button>
                      {overridden && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => resetLimit(row.name)}
                          aria-label="Use default"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <Button
          className="w-full py-6 text-lg rounded-xl shadow-md"
          onClick={handleSave}
          disabled={updateMutation.isPending}
        >
          {updateMutation.isPending ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <Save className="mr-2 h-5 w-5" />
          )}
          Save settings
        </Button>
      </div>
    </div>
  );
}
