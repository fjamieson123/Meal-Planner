import { db, mealsTable } from "@workspace/db";

const seedMeals = [
  {
    name: "Sheet Pan Chicken Fajitas",
    proteinType: "Chicken",
    mealType: "Dinner",
    isLeftoverFriendly: true,
    ingredients: ["chicken breast", "bell peppers", "red onion", "fajita seasoning", "olive oil", "tortillas", "lime"],
    notes: "Cilantro-lime crema on the side",
  },
  {
    name: "Beef and Broccoli",
    proteinType: "Beef",
    mealType: "Dinner",
    isLeftoverFriendly: true,
    ingredients: ["flank steak", "broccoli florets", "garlic", "ginger", "soy sauce", "brown sugar", "sesame oil", "jasmine rice"],
  },
  {
    name: "Shrimp Scampi Linguine",
    proteinType: "Shrimp",
    mealType: "Dinner",
    isLeftoverFriendly: false,
    ingredients: ["shrimp", "linguine", "garlic", "butter", "white wine", "lemon", "parsley", "red pepper flakes"],
  },
  {
    name: "Caprese Sandwich",
    proteinType: "Vegetarian",
    mealType: "Lunch",
    isLeftoverFriendly: false,
    ingredients: ["ciabatta", "fresh mozzarella", "tomatoes", "basil", "balsamic glaze", "olive oil"],
  },
  {
    name: "Crispy Tofu Bowl",
    proteinType: "Tofu",
    mealType: "Both",
    isLeftoverFriendly: true,
    ingredients: ["extra firm tofu", "cornstarch", "soy sauce", "maple syrup", "sriracha", "brown rice", "edamame", "cucumber"],
  },
  {
    name: "Salmon with Lemon Orzo",
    proteinType: "Fish",
    mealType: "Dinner",
    isLeftoverFriendly: true,
    ingredients: ["salmon fillets", "orzo", "lemon", "spinach", "feta", "dill", "olive oil"],
  },
  {
    name: "Egg Salad on Sourdough",
    proteinType: "Eggs",
    mealType: "Lunch",
    isLeftoverFriendly: false,
    ingredients: ["eggs", "mayonnaise", "dijon mustard", "chives", "celery", "sourdough bread"],
  },
];

async function main() {
  const existing = await db.select().from(mealsTable);
  if (existing.length > 0) {
    console.log(`Skipping seed — ${existing.length} meals already exist.`);
    return;
  }
  await db.insert(mealsTable).values(seedMeals);
  console.log(`Seeded ${seedMeals.length} meals.`);
}

main().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
