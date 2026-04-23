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

Schema: `lib/db/src/schema/meals.ts` — `meals`, `plans`, `plan_entries`, `shopping_checks` (composite PK on mealId+ingredient). API spec at `lib/api-spec/openapi.yaml` drives codegen for Zod and React Query hooks.

Plan generator: `artifacts/api-server/src/lib/planGenerator.ts` — three-pass (strict → allow dupes → force fill).
