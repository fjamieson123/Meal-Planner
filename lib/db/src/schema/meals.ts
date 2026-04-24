import { pgTable, serial, text, boolean, timestamp, integer, primaryKey, jsonb } from "drizzle-orm/pg-core";

export const mealsTable = pgTable("meals", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),
  name: text("name").notNull(),
  proteinType: text("protein_type").notNull(),
  notes: text("notes"),
  recipeText: text("recipe_text"),
  recipeURL: text("recipe_url"),
  ingredients: text("ingredients").array().notNull().default([]),
  mealType: text("meal_type").notNull().default("Dinner"),
  isLeftoverFriendly: boolean("is_leftover_friendly").notNull().default(false),
  isHidden: boolean("is_hidden").notNull().default(false),
  tags: text("tags").array().notNull().default([]),
  servings: integer("servings").notNull().default(2),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type Meal = typeof mealsTable.$inferSelect;

export const plansTable = pgTable("plans", {
  id: serial("id").primaryKey(),
  userId: text("user_id"),
  isCurrent: boolean("is_current").notNull().default(false),
  constraintsRelaxed: boolean("constraints_relaxed").notNull().default(false),
  message: text("message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Plan = typeof plansTable.$inferSelect;

export const planEntriesTable = pgTable("plan_entries", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id")
    .notNull()
    .references(() => plansTable.id, { onDelete: "cascade" }),
  mealId: integer("meal_id")
    .notNull()
    .references(() => mealsTable.id, { onDelete: "cascade" }),
  plannedType: text("planned_type").notNull(),
  isLeftover: boolean("is_leftover").notNull().default(false),
  position: integer("position").notNull().default(0),
});

export type PlanEntry = typeof planEntriesTable.$inferSelect;

export const shoppingChecksTable = pgTable(
  "shopping_checks",
  {
    mealId: integer("meal_id")
      .notNull()
      .references(() => mealsTable.id, { onDelete: "cascade" }),
    ingredient: text("ingredient").notNull(),
    checked: boolean("checked").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.mealId, table.ingredient] }),
  }),
);

export type ShoppingCheck = typeof shoppingChecksTable.$inferSelect;

export const userSettingsTable = pgTable("user_settings", {
  userId: text("user_id").primaryKey(),
  proteinLimits: jsonb("protein_limits")
    .$type<Record<string, number>>()
    .notNull()
    .default({}),
  defaultMaxPerProtein: integer("default_max_per_protein").notNull().default(3),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type UserSettings = typeof userSettingsTable.$inferSelect;

export const mealSharesTable = pgTable("meal_shares", {
  code: text("code").primaryKey(),
  mealId: integer("meal_id")
    .notNull()
    .references(() => mealsTable.id, { onDelete: "cascade" }),
  fromUserId: text("from_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type MealShare = typeof mealSharesTable.$inferSelect;
