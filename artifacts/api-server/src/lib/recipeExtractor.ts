interface ParsedRecipe {
  ingredients: string[];
  method: string;
}

const INGREDIENT_HEADERS = ["ingredients", "ingredient", "what you'll need", "you will need", "you'll need"];
const METHOD_HEADERS = [
  "method", "methods", "instructions", "instruction", "directions", "direction",
  "steps", "how to make", "how to cook", "preparation", "to make", "procedure",
];
const STOP_HEADERS = [
  "notes", "tips", "nutrition", "nutritional", "serving suggestion", "storage",
  "storing", "freezing", "make ahead", "faqs", "faq", "related recipes",
  "you might also like", "more recipes", "similar recipes", "comments",
  "reviews", "subscribe", "newsletter", "about this recipe", "equipment",
];

function stripHtml(html: string): string {
  let s = html;
  s = s.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ");
  s = s.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ");
  s = s.replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ");
  // Block-level tags become real line breaks. <br> stays as a space so that
  // method paragraphs that use <br> internally don't get fragmented.
  s = s.replace(/<\/?(?:p|li|h[1-6]|div|tr|td|section|article|ol|ul)[^>]*>/gi, "\n");
  s = s.replace(/<br\s*\/?>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  s = s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
  // Collapse runs of spaces/tabs within a line, but keep newlines intact.
  s = s.replace(/[ \t]+/g, " ");
  return s;
}

function findSection(lines: string[], headers: string[], after = 0): number | null {
  for (let i = after; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.length > 60) continue;
    const lower = line.toLowerCase().replace(/^[:•\-– \t]+|[:•\-– \t]+$/g, "");
    for (const h of headers) {
      if (lower === h || lower.startsWith(h + ":") || lower.startsWith(h + "s:")) {
        return i + 1;
      }
    }
  }
  return null;
}

function isIngredientLine(line: string): boolean {
  if (line.length < 3 || line.length > 120) return false;
  const lower = line.toLowerCase();
  const adPatterns = [
    "recipe", "recipes", "easy ", "quick ", "dinner idea", "meal idea",
    "more idea", "view all", "see all", "click", "advertisement",
    "©", "copyright", "servings", "serving:", "prep time", "cook time",
    "total time", "calories", "yield", "ready in", "minute recipe",
    "review", "rating", "stars", "subscribe", "newsletter",
    "most popular", "you might", "related",
  ];
  if (adPatterns.some((p) => lower.includes(p))) return false;
  if (/\d+\s*(minute|minutes|min|hour|hours|hr|star|stars|rating|review|reviews|serving|servings)/i.test(line)) return false;
  const letters = line.replace(/[^A-Za-z]/g, "");
  if (letters.length > 5 && letters === letters.toUpperCase()) return false;
  const methodVerbs = ["preheat", "combine", "stir ", "add to", "bring to", "heat the", "cook for", "bake for", "simmer", "remove from", "place in", "set aside", "transfer", "pour", "fold in"];
  if (methodVerbs.some((v) => lower.startsWith(v))) return false;
  if (/^[\d½¼¾⅓⅔⅛⅙⅕⅜⅝⅞]/.test(line)) return true;
  if (/^[•·\-–*◦]/.test(line)) return true;
  if (lower.startsWith("for the") && line.endsWith(":")) return true;
  if (/^\d+\s*(cup|tbsp|tsp|g\s|g,|kg|ml|oz|lb|pound|tablespoon|teaspoon|bunch|clove|piece|can|pack|handful|pinch|dash|sprig|slice)/i.test(line)) return true;
  return false;
}

function isMethodLine(line: string): boolean {
  if (line.length < 4 || line.length > 800) return false;
  const lower = line.toLowerCase();
  const noise = [
    "subscribe", "newsletter", "print recipe", "pin recipe", "save recipe",
    "advertisement", "©", "copyright", "all rights", "jump to", "skip to",
    "rate this recipe", "leave a review", "share on", "tweet", "facebook",
  ];
  if (noise.some((n) => lower.includes(n))) return false;
  return true;
}

function mergeMethodFragments(lines: string[]): string[] {
  const steps: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const startsNewStep = /^(step\s*)?\d+[.):]?\s/i.test(line);
    const lastStep = steps[steps.length - 1];
    if (startsNewStep || steps.length === 0 || !lastStep) {
      steps.push(line);
      continue;
    }
    // Continuation: glue onto the previous step. Add space unless the previous
    // step ended with mid-sentence punctuation that already implies a break.
    const sep = /[.!?:]$/.test(lastStep) && line.length < 15 ? " " : " ";
    steps[steps.length - 1] = lastStep + sep + line;
  }
  return steps;
}

function parseText(text: string): ParsedRecipe {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const iStart = findSection(lines, INGREDIENT_HEADERS);
  const mStart = findSection(lines, METHOD_HEADERS, (iStart ?? 0));
  const mEnd = findSection(lines, STOP_HEADERS, (mStart ?? 0) + 1);

  let ingredients: string[] = [];
  let methodLines: string[] = [];

  if (iStart !== null) {
    const end = mStart ?? Math.min(iStart + 60, lines.length);
    ingredients = lines.slice(iStart, end).filter(isIngredientLine);
  }
  if (mStart !== null) {
    const end = mEnd ?? Math.min(mStart + 120, lines.length);
    methodLines = lines.slice(mStart, end).filter(isMethodLine);
  }

  if (ingredients.length === 0 && methodLines.length === 0) {
    for (const line of lines) {
      if (isIngredientLine(line)) ingredients.push(line);
      else if (/^(step\s*)?\d+[.):]/i.test(line) && line.length > 20) methodLines.push(line);
    }
  }

  const steps = mergeMethodFragments(methodLines);
  return { ingredients, method: steps.join("\n\n") };
}

export async function extractRecipeFromUrl(url: string): Promise<ParsedRecipe> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate",
        "Cache-Control": "no-cache",
        "Upgrade-Insecure-Requests": "1",
      },
    });
    if (!res.ok) throw new Error(`Failed to fetch (${res.status})`);
    const html = await res.text();
    const text = stripHtml(html);
    return parseText(text);
  } finally {
    clearTimeout(timeout);
  }
}
