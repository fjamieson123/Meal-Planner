export type Aisle =
  | "Produce"
  | "Meat & Seafood"
  | "Dairy & Eggs"
  | "Bakery"
  | "Pantry"
  | "Spices & Herbs"
  | "Frozen"
  | "Drinks"
  | "Other";

export const AISLE_ORDER: Aisle[] = [
  "Produce",
  "Meat & Seafood",
  "Dairy & Eggs",
  "Bakery",
  "Pantry",
  "Spices & Herbs",
  "Frozen",
  "Drinks",
  "Other",
];

const AISLE_KEYWORDS: Array<{ aisle: Aisle; words: string[] }> = [
  {
    aisle: "Meat & Seafood",
    words: [
      "chicken", "beef", "pork", "lamb", "turkey", "duck", "veal", "bacon",
      "sausage", "chorizo", "ham", "salami", "prosciutto", "pancetta",
      "mince", "ground beef", "ground turkey", "ground pork", "ground chicken",
      "steak", "ribs", "brisket", "tenderloin", "thigh", "thighs", "breast", "wing",
      "drumstick", "fillet", "filet", "cutlet", "loin", "shoulder",
      "salmon", "tuna", "cod", "haddock", "tilapia", "trout", "halibut",
      "shrimp", "prawn", "scallop", "mussel", "clam", "oyster", "crab", "lobster",
      "fish", "anchov", "sardine", "calamari", "squid",
    ],
  },
  {
    aisle: "Dairy & Eggs",
    words: [
      "milk", "cream", "butter", "yogurt", "yoghurt", "cheese", "cheddar",
      "parmesan", "mozzarella", "feta", "ricotta", "cottage cheese", "brie",
      "gouda", "swiss", "goat cheese", "cream cheese", "sour cream",
      "creme fraiche", "mascarpone", "egg", "eggs", "ghee", "buttermilk",
      "halloumi", "paneer",
    ],
  },
  {
    aisle: "Produce",
    words: [
      "lettuce", "spinach", "kale", "arugula", "rocket", "chard", "cabbage",
      "tomato", "tomatoes", "cucumber", "carrot", "celery", "onion", "shallot",
      "garlic", "ginger", "potato", "potatoes", "sweet potato", "yam",
      "broccoli", "cauliflower", "asparagus", "zucchini", "courgette", "squash",
      "pumpkin", "eggplant", "aubergine", "pepper", "peppers", "bell pepper",
      "chili", "chilli", "jalapeno", "jalapeño", "mushroom", "mushrooms",
      "leek", "scallion", "spring onion", "green onion", "fennel", "radish",
      "beet", "beetroot", "turnip", "parsnip", "corn", "sweetcorn",
      "lemon", "lime", "orange", "apple", "banana", "grape", "berry", "berries",
      "strawberr", "blueberr", "raspberr", "blackberr", "mango", "pineapple",
      "avocado", "watermelon", "melon", "peach", "pear", "plum", "cherry",
      "pomegranate", "grapefruit", "kiwi", "fig", "date",
      "basil", "cilantro", "coriander", "parsley", "mint", "dill", "rosemary",
      "thyme", "sage", "chive", "tarragon", "bay leaf",
      "salad", "greens", "sprout", "edamame", "snap pea", "snow pea", "green bean",
    ],
  },
  {
    aisle: "Bakery",
    words: [
      "bread", "loaf", "baguette", "ciabatta", "focaccia", "sourdough",
      "bun", "buns", "roll", "rolls", "tortilla", "wrap", "pita", "naan",
      "croissant", "bagel", "muffin", "cake", "pastry",
    ],
  },
  {
    aisle: "Frozen",
    words: ["frozen", "ice cream", "ice-cream"],
  },
  {
    aisle: "Spices & Herbs",
    words: [
      "salt", "pepper", "paprika", "cumin", "coriander seed", "turmeric",
      "cinnamon", "nutmeg", "cardamom", "clove", "cloves", "allspice",
      "ginger powder", "garlic powder", "onion powder", "chili powder",
      "chilli powder", "cayenne", "oregano", "thyme dried", "basil dried",
      "rosemary dried", "bay leaves", "saffron", "vanilla", "vanilla extract",
      "curry powder", "garam masala", "five spice", "italian seasoning",
      "fennel seed", "mustard seed", "celery seed", "sesame seed",
      "red pepper flake", "smoked paprika", "za'atar", "sumac", "harissa",
    ],
  },
  {
    aisle: "Drinks",
    words: [
      "wine", "beer", "stock", "broth", "juice", "soda", "tea", "coffee",
      "coke", "lemonade", "tonic", "sparkling water",
    ],
  },
  {
    aisle: "Pantry",
    words: [
      "rice", "pasta", "noodle", "spaghetti", "penne", "linguine", "macaroni",
      "fettuccine", "rigatoni", "lasagna", "lasagne", "couscous", "quinoa",
      "barley", "oats", "oatmeal", "polenta", "bulgur", "farro",
      "flour", "sugar", "brown sugar", "powdered sugar", "honey", "maple syrup",
      "molasses", "cornstarch", "cornflour", "baking powder", "baking soda",
      "yeast", "cocoa", "chocolate", "chocolate chip",
      "olive oil", "vegetable oil", "canola oil", "sesame oil", "coconut oil",
      "sunflower oil",
      "vinegar", "balsamic", "soy sauce", "tamari", "fish sauce", "oyster sauce",
      "hoisin", "worcestershire", "mustard", "mayonnaise", "mayo", "ketchup",
      "sriracha", "tabasco", "hot sauce", "tahini", "miso",
      "bean", "beans", "chickpea", "chickpeas", "lentil", "lentils",
      "black bean", "kidney bean", "white bean", "cannellini", "pinto",
      "tomato sauce", "tomato paste", "passata", "canned tomato",
      "coconut milk", "coconut cream",
      "peanut butter", "almond butter", "jam", "jelly", "marmalade",
      "nuts", "almond", "walnut", "pecan", "cashew", "pistachio", "hazelnut",
      "pine nut", "raisin", "cranberr",
      "stock cube", "bouillon", "broth cube", "tortilla chip", "cracker",
      "panko", "breadcrumb", "cereal", "granola",
    ],
  },
];

const cleanText = (s: string): string => {
  // Strip leading qty/units like "2 cups", "1 lb", "200g", "1/2 tsp"
  const lower = s.toLowerCase();
  // Remove digits, fractions and common units at the start
  return lower
    .replace(/^[\d\s\/.\-–]+/, "")
    .replace(
      /^(cup|cups|tbsp|tablespoon|tablespoons|tsp|teaspoon|teaspoons|oz|ounce|ounces|lb|lbs|pound|pounds|g|gram|grams|kg|kilogram|kilograms|ml|milliliter|milliliters|l|liter|liters|pinch|dash|clove|cloves|can|cans|jar|jars|bunch|bunches|sprig|sprigs|piece|pieces|slice|slices|head|stick|sticks|pack|packet|package|bottle|bottles)\b\.?\s*/i,
      "",
    )
    .replace(/\(.*?\)/g, "")
    .trim();
};

export function classifyIngredient(raw: string): Aisle {
  const text = cleanText(raw);
  // Score each aisle by best (longest) keyword match
  let best: { aisle: Aisle; len: number } | null = null;
  for (const { aisle, words } of AISLE_KEYWORDS) {
    for (const w of words) {
      if (text.includes(w)) {
        if (!best || w.length > best.len) best = { aisle, len: w.length };
      }
    }
  }
  return best?.aisle ?? "Other";
}

// Normalised key for deduping the same ingredient across recipes.
export function ingredientKey(raw: string): string {
  return cleanText(raw).replace(/[,.;]+$/g, "").trim();
}
