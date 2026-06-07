interface ExtractedRecipe {
  name: string | null;
  proteinGuess: string | null;
  servings: number | null;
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

// Order matters: more specific first.
const PROTEIN_KEYWORDS: Array<{ protein: string; keywords: string[] }> = [
  { protein: "Fish", keywords: ["salmon", "tuna", "cod", "haddock", "trout", "snapper", "barramundi", "mackerel", "sardine", "anchovy", "fish fillet", "white fish", "fish "] },
  { protein: "Shrimp", keywords: ["shrimp", "prawn"] },
  { protein: "Chicken", keywords: ["chicken", "rooster", "poultry"] },
  { protein: "Beef", keywords: ["beef", "steak", "mince", "ground beef", "brisket", "ribeye", "sirloin"] },
  { protein: "Pork", keywords: ["pork", "bacon", "ham", "sausage", "chorizo", "pancetta", "prosciutto"] },
  { protein: "Eggs", keywords: ["egg", "eggs", "frittata", "omelet", "omelette", "quiche"] },
  { protein: "Tofu", keywords: ["tofu", "tempeh"] },
];

const VEG_HINTS = ["vegetarian", "vegan", "plant-based", "lentil", "chickpea", "black bean", "kidney bean"];

function stripHtml(html: string): string {
  let s = html;
  s = s.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ");
  s = s.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ");
  s = s.replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ");
  s = s.replace(/<\/?(?:p|li|h[1-6]|div|tr|td|section|article|ol|ul)[^>]*>/gi, "\n");
  s = s.replace(/<br\s*\/?>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  s = decodeEntities(s);
  s = s.replace(/[ \t]+/g, " ");
  return s;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(parseInt(c, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCharCode(parseInt(c, 16)));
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
    steps[steps.length - 1] = lastStep + " " + line;
  }
  return steps;
}

function parseText(text: string): { ingredients: string[]; method: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const iStart = findSection(lines, INGREDIENT_HEADERS);
  const mStart = findSection(lines, METHOD_HEADERS, iStart ?? 0);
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

// ----- JSON-LD parsing -----

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const raw = (m[1] ?? "").trim();
    if (!raw) continue;
    try {
      // Some sites HTML-escape inside JSON-LD; decode first.
      blocks.push(JSON.parse(decodeEntities(raw)));
    } catch {
      // Fall back: strip trailing commas and try once more
      try {
        blocks.push(JSON.parse(decodeEntities(raw).replace(/,(\s*[}\]])/g, "$1")));
      } catch {
        // skip
      }
    }
  }
  return blocks;
}

function findRecipeNode(node: unknown): Record<string, unknown> | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const t = obj["@type"];
    const isRecipe = (typeof t === "string" && t.toLowerCase() === "recipe")
      || (Array.isArray(t) && t.some((x) => typeof x === "string" && x.toLowerCase() === "recipe"));
    if (isRecipe) return obj;
    if (obj["@graph"]) {
      const found = findRecipeNode(obj["@graph"]);
      if (found) return found;
    }
    // Some sites wrap: { mainEntity: { @type: Recipe } }
    if (obj["mainEntity"]) {
      const found = findRecipeNode(obj["mainEntity"]);
      if (found) return found;
    }
  }
  return null;
}

function asString(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  return null;
}

function parseYield(v: unknown): number | null {
  if (typeof v === "number") return Math.max(1, Math.round(v));
  if (Array.isArray(v)) {
    for (const item of v) {
      const n = parseYield(item);
      if (n !== null) return n;
    }
    return null;
  }
  if (typeof v === "string") {
    const m = v.match(/(\d+)/);
    if (m) return Math.max(1, parseInt(m[1]!, 10));
  }
  return null;
}

function parseInstructions(v: unknown): string {
  if (!v) return "";
  if (typeof v === "string") return decodeEntities(v).trim();
  if (Array.isArray(v)) {
    const parts: string[] = [];
    let stepNum = 1;
    for (const item of v) {
      if (typeof item === "string") {
        parts.push(`${stepNum}. ${decodeEntities(item).trim()}`);
        stepNum++;
        continue;
      }
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const t = obj["@type"];
        // HowToSection contains nested itemListElement
        if (typeof t === "string" && t.toLowerCase() === "howtosection") {
          const sectionName = asString(obj["name"]);
          if (sectionName) parts.push(`\n${sectionName}\n`);
          parts.push(parseInstructions(obj["itemListElement"]));
          continue;
        }
        const text = asString(obj["text"]) ?? asString(obj["name"]);
        if (text) {
          parts.push(`${stepNum}. ${stripHtml(text).trim()}`);
          stepNum++;
        }
      }
    }
    return parts.filter((p) => p.length > 0).join("\n\n");
  }
  return "";
}

function parseIngredientsList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => (typeof x === "string" ? decodeEntities(x).replace(/\s+/g, " ").trim() : null))
    .filter((x): x is string => !!x && x.length > 0);
}

function inferProtein(name: string | null, ingredients: string[]): string | null {
  const haystack = [
    name ?? "",
    ingredients.join(" "),
  ].join(" ").toLowerCase();
  if (!haystack.trim()) return null;
  for (const { protein, keywords } of PROTEIN_KEYWORDS) {
    if (keywords.some((kw) => haystack.includes(kw))) return protein;
  }
  if (VEG_HINTS.some((kw) => haystack.includes(kw))) return "Vegetarian";
  return null;
}

function findOgTitle(html: string): string | null {
  const m = html.match(/<meta\s+(?:property|name)=["'](?:og:title|twitter:title)["']\s+content=["']([^"']+)["']/i)
    ?? html.match(/<meta\s+content=["']([^"']+)["']\s+(?:property|name)=["'](?:og:title|twitter:title)["']/i);
  if (m && m[1]) return decodeEntities(m[1]).trim();
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch && titleMatch[1]) return decodeEntities(titleMatch[1]).trim().split(/\s+[-–|]\s+/)[0]!.trim();
  return null;
}

function findServesInText(text: string): number | null {
  const m = text.match(/serves\s*[:\-]?\s*(\d{1,2})/i)
    ?? text.match(/(\d{1,2})\s*servings?/i)
    ?? text.match(/yields?\s*[:\-]?\s*(\d{1,2})/i);
  if (m && m[1]) {
    const n = parseInt(m[1]!, 10);
    if (n >= 1 && n <= 20) return n;
  }
  return null;
}

const BOT_PHRASES = [
  "captcha", "cloudflare", "access denied", "403 forbidden",
  "robot", "automated", "bot detection", "human verification",
  "stopping scalpers", "are you human", "unusual traffic",
  "ddos", "ray id", "please verify", "checking your browser",
];

function isBotBlocked(html: string, status: number): boolean {
  if (status === 403 || status === 429 || status === 503) return true;
  const lower = html.slice(0, 8000).toLowerCase();
  return BOT_PHRASES.some((p) => lower.includes(p));
}

const HEADERS_CHROME = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "max-age=0",
  "Upgrade-Insecure-Requests": "1",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Sec-Ch-Ua": '"Google Chrome";v="125", "Chromium";v="125", "Not.A/Brand";v="24"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"macOS"',
};

const HEADERS_SAFARI = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "no-cache",
  "Upgrade-Insecure-Requests": "1",
};

async function fetchHtml(url: string, headers: Record<string, string>): Promise<{ html: string; status: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers,
    });
    const html = await res.text();
    return { html, status: res.status };
  } finally {
    clearTimeout(timeout);
  }
}

export async function extractRecipeFromUrl(url: string): Promise<ExtractedRecipe> {
  // Try Chrome headers first, fall back to Safari on bot detection.
  let html: string;
  let status: number;

  ({ html, status } = await fetchHtml(url, HEADERS_CHROME));

  if (isBotBlocked(html, status)) {
    // Brief pause then retry with Safari UA.
    await new Promise((r) => setTimeout(r, 800));
    ({ html, status } = await fetchHtml(url, HEADERS_SAFARI));
  }

  if (!html || isBotBlocked(html, status)) {
    throw new Error("BLOCKED");
  }

  // Try JSON-LD first.
  let name: string | null = null;
  let servings: number | null = null;
  let ingredients: string[] = [];
  let method = "";
  for (const block of extractJsonLdBlocks(html)) {
    const recipe = findRecipeNode(block);
    if (!recipe) continue;
    name = name ?? asString(recipe["name"]);
    if (servings === null) servings = parseYield(recipe["recipeYield"]);
    const ldIngredients = parseIngredientsList(recipe["recipeIngredient"]);
    if (ldIngredients.length > ingredients.length) ingredients = ldIngredients;
    const ldMethod = parseInstructions(recipe["recipeInstructions"]);
    if (ldMethod && ldMethod.length > method.length) method = ldMethod;
  }

  // Fallbacks.
  if (!name) name = findOgTitle(html);

  const text = stripHtml(html);
  if (ingredients.length === 0 || !method) {
    const heuristic = parseText(text);
    if (ingredients.length === 0) ingredients = heuristic.ingredients;
    if (!method) method = heuristic.method;
  }
  if (servings === null) servings = findServesInText(text);

  const proteinGuess = inferProtein(name, ingredients);

  return { name, proteinGuess, servings, ingredients, method };
}
