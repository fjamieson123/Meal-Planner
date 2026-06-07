import { useState, useEffect, type KeyboardEvent } from "react";
import { useLocation, useParams } from "wouter";
import { useForm, useFieldArray, useController } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useCreateMeal,
  useUpdateMeal,
  useGetMeal,
  useExtractRecipe,
  getListMealsQueryKey,
  getGetMealQueryKey,
  getGetMealStatsQueryKey,
  getListMealTagsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import {
  ArrowLeft,
  Plus,
  Trash2,
  Loader2,
  Wand2,
  Link as LinkIcon,
  AlignLeft,
  EyeOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const mealSchema = z.object({
  name: z.string().min(1, "Name is required"),
  proteinType: z.string().min(1, "Protein type is required"),
  mealType: z.enum(["Lunch", "Dinner", "Both"]),
  isLeftoverFriendly: z.boolean(),
  isHidden: z.boolean(),
  tags: z.array(z.string()),
  servings: z.coerce.number().int().min(1, "Must serve at least 1").max(20, "Max 20"),
  ingredients: z.array(z.object({ value: z.string() })),
  notes: z.string().nullable().optional(),
  recipeText: z.string().nullable().optional(),
  recipeURL: z.string().url("Must be a valid URL").or(z.literal("")).nullable().optional(),
});

type MealFormValues = z.infer<typeof mealSchema>;

const PROTEIN_PRESETS = [
  "Chicken", "Beef", "Pork", "Fish", "Shrimp", "Eggs", "Tofu", "Vegetarian", "Other"
];

function TagsField({ control }: { control: any }) {
  const { field } = useController({ name: "tags", control });
  const tags = (field.value as string[]) ?? [];
  const [draft, setDraft] = useState("");

  const commit = (raw: string) => {
    const v = raw.trim().replace(/^#+/, "");
    if (!v) return;
    if (v.length > 40) {
      toast.error("Tag is too long (max 40 chars)");
      return;
    }
    if (tags.includes(v)) return;
    field.onChange([...tags, v]);
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
      if (draft.trim()) {
        e.preventDefault();
        commit(draft);
        setDraft("");
      }
    } else if (e.key === "Backspace" && draft === "" && tags.length > 0) {
      e.preventDefault();
      field.onChange(tags.slice(0, -1));
    }
  };

  const remove = (t: string) => {
    field.onChange(tags.filter((x) => x !== t));
  };

  return (
    <div className="space-y-2">
      <Label className="text-base">Groups (tags)</Label>
      <div className="rounded-md border bg-background px-2 py-1.5 flex flex-wrap gap-1.5 items-center min-h-[42px]">
        {tags.map((t) => (
          <Badge
            key={t}
            variant="outline"
            className="bg-primary/5 border-primary/20 text-primary text-xs gap-1 px-2 py-0.5"
          >
            {t}
            <button
              type="button"
              className="text-primary/70 hover:text-primary"
              onClick={() => remove(t)}
              aria-label={`Remove ${t}`}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        <input
          type="text"
          className="flex-1 min-w-[120px] bg-transparent outline-none text-sm py-1 px-1"
          placeholder={tags.length === 0 ? "e.g. gluten-free, winter, salads" : "Add tag…"}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={() => {
            if (draft.trim()) {
              commit(draft);
              setDraft("");
            }
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Press Enter or comma to add. Used on the Plan page to filter which recipes get used.
      </p>
    </div>
  );
}

export default function MealFormPage() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const id = params.id ? parseInt(params.id) : null;
  const isEditing = !!id;

  const queryClient = useQueryClient();

  const { data: existingMeal, isLoading: loadingMeal } = useGetMeal(id || 0, {
    query: { enabled: isEditing, queryKey: getGetMealQueryKey(id || 0) }
  });

  const createMealMutation = useCreateMeal();
  const updateMealMutation = useUpdateMeal();
  const extractRecipeMutation = useExtractRecipe();

  const form = useForm<MealFormValues>({
    resolver: zodResolver(mealSchema),
    defaultValues: {
      name: "",
      proteinType: "Chicken",
      mealType: "Dinner",
      isLeftoverFriendly: false,
      isHidden: false,
      tags: [],
      servings: 2,
      ingredients: [{ value: "" }],
      notes: "",
      recipeText: "",
      recipeURL: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    name: "ingredients",
    control: form.control,
  });

  const [customProtein, setCustomProtein] = useState(false);
  const [recipeMode, setRecipeMode] = useState<"url" | "text" | "skip">("skip");

  useEffect(() => {
    if (existingMeal) {
      form.reset({
        name: existingMeal.name,
        proteinType: existingMeal.proteinType,
        mealType: existingMeal.mealType as any,
        isLeftoverFriendly: existingMeal.isLeftoverFriendly,
        isHidden: existingMeal.isHidden ?? false,
        tags: existingMeal.tags ?? [],
        servings: existingMeal.servings ?? 2,
        ingredients: existingMeal.ingredients.map(i => ({ value: i })),
        notes: existingMeal.notes || "",
        recipeText: existingMeal.recipeText || "",
        recipeURL: existingMeal.recipeURL || "",
      });

      if (!PROTEIN_PRESETS.includes(existingMeal.proteinType)) {
        setCustomProtein(true);
      }

      if (existingMeal.recipeURL) setRecipeMode("url");
      else if (existingMeal.recipeText) setRecipeMode("text");
      else setRecipeMode("skip");
    }
  }, [existingMeal, form]);

  const onSubmit = (data: MealFormValues) => {
    const payload = {
      ...data,
      ingredients: data.ingredients.map(i => i.value).filter(v => v.trim() !== ""),
    };

    if (isEditing && id) {
      updateMealMutation.mutate(
        { id, data: payload },
        {
          onSuccess: () => {
            toast.success("Meal updated successfully");
            queryClient.invalidateQueries({ queryKey: getListMealsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetMealQueryKey(id) });
            queryClient.invalidateQueries({ queryKey: getGetMealStatsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getListMealTagsQueryKey() });
            setLocation("/");
          },
          onError: () => toast.error("Failed to update meal"),
        }
      );
    } else {
      createMealMutation.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast.success("Meal created successfully");
            queryClient.invalidateQueries({ queryKey: getListMealsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetMealStatsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getListMealTagsQueryKey() });
            setLocation("/");
          },
          onError: () => toast.error("Failed to create meal"),
        }
      );
    }
  };

  const handleExtractRecipe = async () => {
    const url = form.getValues("recipeURL");
    if (!url) {
      toast.error("Please enter a URL first");
      return;
    }

    toast.promise(extractRecipeMutation.mutateAsync({ data: { url } }), {
      loading: "Extracting recipe...",
      success: (data) => {
        const filledParts: string[] = [];

        if (data.name) {
          form.setValue("name", data.name, { shouldDirty: true });
          filledParts.push("name");
        }

        if (data.proteinGuess) {
          if (PROTEIN_PRESETS.includes(data.proteinGuess)) {
            form.setValue("proteinType", data.proteinGuess, { shouldDirty: true });
            setCustomProtein(false);
          } else {
            form.setValue("proteinType", data.proteinGuess, { shouldDirty: true });
            setCustomProtein(true);
          }
          filledParts.push("protein");
        }

        if (typeof data.servings === "number" && data.servings > 0) {
          form.setValue("servings", Math.min(20, data.servings), { shouldDirty: true });
          filledParts.push("serves");
        }

        if (data.ingredients?.length) {
          const currentIngredients = form.getValues("ingredients");
          const lastEmpty = currentIngredients.length === 1 && currentIngredients[0]?.value === "";

          if (lastEmpty) {
            form.setValue("ingredients", data.ingredients.map((i: string) => ({ value: i })));
          } else {
            data.ingredients.forEach((i: string) => append({ value: i }));
          }
          filledParts.push("ingredients");
        }

        if (data.method) {
          form.setValue("recipeText", data.method);
          setRecipeMode("text");
          filledParts.push("method");
        }

        if (filledParts.length === 0) return "Recipe page found but nothing usable extracted.";
        return `Extracted: ${filledParts.join(", ")}`;
      },
      error: "Failed to extract recipe. The site might block scrapers.",
    });
  };

  if (isEditing && loadingMeal) {
    return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-primary w-8 h-8" /></div>;
  }

  const isPending = createMealMutation.isPending || updateMealMutation.isPending;

  return (
    <div className="flex flex-col h-full animate-in slide-in-from-bottom-4 duration-300">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 flex items-center gap-4 sm:rounded-t-2xl sm:bg-card/80">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/")} className="-ml-2">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-xl font-bold font-serif text-primary">
            {isEditing ? "Edit Meal" : "New Meal"}
          </h1>
        </div>
      </header>

      <div className="p-4 overflow-y-auto pb-24">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="space-y-6 bg-card p-5 rounded-2xl border shadow-sm">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base">What's this called?</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Garlic Butter Salmon" className="text-lg py-6" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="proteinType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Protein</FormLabel>
                      {customProtein ? (
                        <div className="flex gap-2">
                          <FormControl>
                            <Input placeholder="Custom protein..." {...field} />
                          </FormControl>
                          <Button variant="outline" type="button" onClick={() => {
                            setCustomProtein(false);
                            field.onChange("Chicken");
                          }}>Preset</Button>
                        </div>
                      ) : (
                        <Select
                          value={PROTEIN_PRESETS.includes(field.value) ? field.value : "Other"}
                          onValueChange={(val) => {
                            if (val === "Other") {
                              setCustomProtein(true);
                              field.onChange("");
                            } else {
                              field.onChange(val);
                            }
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select protein" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {PROTEIN_PRESETS.map(p => (
                              <SelectItem key={p} value={p}>{p}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="mealType"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>When do you eat this?</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          value={field.value}
                          className="flex gap-2"
                        >
                          {["Lunch", "Dinner", "Both"].map((type) => (
                            <FormItem key={type} className="flex items-center space-x-0 space-y-0 relative flex-1">
                              <FormControl>
                                <RadioGroupItem value={type} id={`meal-type-${type}`} className="sr-only" />
                              </FormControl>
                              <Label
                                htmlFor={`meal-type-${type}`}
                                className={`w-full text-center px-3 py-2 border rounded-md cursor-pointer transition-colors ${
                                  field.value === type
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-background hover:bg-muted"
                                }`}
                              >
                                {type}
                              </Label>
                            </FormItem>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="servings"
                render={({ field }) => (
                  <FormItem className="rounded-xl border p-4 shadow-sm bg-background">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">How many does it serve?</FormLabel>
                        <FormDescription>
                          The recipe yields this many portions.
                        </FormDescription>
                      </div>
                      <div className="flex items-center gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-10 w-10 rounded-full"
                          onClick={() => field.onChange(Math.max(1, (field.value ?? 2) - 1))}
                          disabled={(field.value ?? 2) <= 1}
                        >
                          -
                        </Button>
                        <span className="text-xl font-bold w-6 text-center">{field.value ?? 2}</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-10 w-10 rounded-full text-primary border-primary/20 hover:bg-primary/10"
                          onClick={() => field.onChange(Math.min(20, (field.value ?? 2) + 1))}
                          disabled={(field.value ?? 2) >= 20}
                        >
                          +
                        </Button>
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isLeftoverFriendly"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-xl border p-4 shadow-sm bg-background">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Leftover friendly?</FormLabel>
                      <FormDescription>
                        Do leftovers reheat well for lunch the next day?
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isHidden"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-xl border p-4 shadow-sm bg-background">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base flex items-center gap-2">
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                        Hide from planner
                      </FormLabel>
                      <FormDescription>
                        Keep it saved but skip it when generating meal plans.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <TagsField control={form.control} />
            </div>

            <div className="space-y-4 bg-card p-5 rounded-2xl border shadow-sm">
              <div className="flex items-center justify-between">
                <Label className="text-base">Ingredients</Label>
              </div>

              <div className="space-y-2">
                {fields.map((field, index) => (
                  <FormField
                    key={field.id}
                    control={form.control}
                    name={`ingredients.${index}.value`}
                    render={({ field: inputField }) => (
                      <FormItem>
                        <FormControl>
                          <div className="flex items-center gap-2">
                            <Input placeholder={`Ingredient ${index + 1}`} {...inputField} />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => remove(index)}
                              disabled={fields.length === 1}
                              className="shrink-0 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 text-primary border-primary/20 hover:bg-primary/5"
                onClick={() => append({ value: "" })}
              >
                <Plus className="mr-2 h-4 w-4" /> Add ingredient
              </Button>
            </div>

            <div className="space-y-4 bg-card p-5 rounded-2xl border shadow-sm">
              <Label className="text-base">Recipe & Notes</Label>

              <Tabs value={recipeMode} onValueChange={(v: any) => setRecipeMode(v)} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="skip">None</TabsTrigger>
                  <TabsTrigger value="url"><LinkIcon className="h-4 w-4 mr-2"/> URL</TabsTrigger>
                  <TabsTrigger value="text"><AlignLeft className="h-4 w-4 mr-2"/> Text</TabsTrigger>
                </TabsList>

                <TabsContent value="url" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="recipeURL"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex gap-2">
                          <FormControl>
                            <Input placeholder="https://..." {...field} value={field.value || ""} />
                          </FormControl>
                          <Button
                            type="button"
                            onClick={handleExtractRecipe}
                            disabled={!field.value || extractRecipeMutation.isPending}
                            className="shrink-0"
                          >
                            {extractRecipeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                          </Button>
                        </div>
                        <FormDescription>
                          Paste a URL and tap the wand. We'll fill in the name, protein, serves,
                          ingredients and method when the page is readable.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                <TabsContent value="text" className="mt-4">
                  <FormField
                    control={form.control}
                    name="recipeText"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Textarea
                            placeholder="Step 1..."
                            className="min-h-[150px]"
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>
              </Tabs>

              <div className="pt-4 border-t mt-4">
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Personal Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="e.g. Needs extra salt, cook for 5 mins less..."
                          className="resize-none"
                          {...field}
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <Button type="submit" className="w-full py-6 text-lg rounded-xl shadow-md" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
              {isEditing ? "Save Changes" : "Save Meal"}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}
