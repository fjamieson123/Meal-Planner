# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## MealDecider App

iPhone-first web app for personal meal planning. Located at `artifacts/meal-decider` (path `/`), backed by Express API at `artifacts/api-server` (path `/api`).

Features:
- Meals tab: CRUD for meals with protein type, meal type (Lunch/Dinner/Both), leftover-friendly toggle, ingredients, recipe URL/text, notes. Stats strip on top.
- Plan tab: pick lunch + dinner counts, generator picks meals with max-3-per-protein constraint, leftover-friendly dinners auto-fill lunch slots first. Share-as-text via clipboard.
- Shopping tab: ingredients grouped by meal with persistent checkboxes (server-side state keyed on mealId+ingredient).
- Recipe extraction: server-side fetch + heuristic HTML parser at `POST /api/recipe/extract`.

Schema: `lib/db/src/schema/meals.ts` — `meals`, `plans`, `plan_entries`, `shopping_checks` (composite PK on mealId+ingredient). `meals` and `plans` carry a nullable `userId` text column for per-user ownership. API spec at `lib/api-spec/openapi.yaml` drives codegen for Zod and React Query hooks.

## Authentication

Multi-user accounts via Clerk (provisioned through `setupClerkWhitelabelAuth`).

- **Server**: `artifacts/api-server/src/middlewares/clerkProxyMiddleware.ts` proxies `CLERK_PROXY_PATH`. `clerkMiddleware()` is mounted globally. `requireAuth` middleware (in `src/middlewares/requireAuth.ts`) reads `auth.sessionClaims.userId || auth.userId`, sets `req.userId`, and on first sight of a new user claims any unowned (legacy/seeded) meals so the first signed-in account inherits the demo set. All `meals`, `plan`, `shopping` routes use `requireAuth` and filter by `req.userId`. Shopping checks are scoped via meal ownership (PK unchanged).
- **Client**: `App.tsx` wraps the app in `ClerkProvider` with `routerPush`/`routerReplace` wired to wouter. Routes `/sign-in/*?` and `/sign-up/*?` render branded `<SignIn>` / `<SignUp>` components. The home route uses `<Show when="signed-in/out">` to swap between the meal list and a marketing landing page (`pages/landing.tsx`). All other app routes are wrapped in `<ProtectedRoute>` which redirects signed-out users home. Sign-out lives in a top-right account menu inside `Layout`. A `useClerk` listener clears the React Query cache on user-id change to avoid leaking another user's meals on switch.
- **Theming**: Clerk appearance uses `shadcn` theme + `cssLayerName: "clerk"` (declared in `index.css` `@layer theme, base, clerk, components, utilities`). Variables map to terracotta primary + warm off-white surfaces. `vite.config.ts` uses `tailwindcss({ optimize: false })` so the cascade layer ordering is preserved.

Plan generator: `artifacts/api-server/src/lib/planGenerator.ts` — three-pass (strict → allow dupes → force fill).
