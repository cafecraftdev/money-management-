import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const transactions = sqliteTable("transactions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userEmail: text("user_email").notNull(),
  type: text("type", { enum: ["income", "expense"] }).notNull(),
  amountPaise: integer("amount_paise").notNull(),
  category: text("category").notNull(),
  date: text("date").notNull(),
  merchant: text("merchant").notNull(),
  account: text("account").notNull().default("UPI"),
  note: text("note").notNull().default(""),
  recurring: integer("recurring", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("transactions_user_date_idx").on(table.userEmail, table.date),
  index("transactions_user_category_idx").on(table.userEmail, table.category),
]);

export const budgets = sqliteTable("budgets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userEmail: text("user_email").notNull(),
  category: text("category").notNull(),
  limitPaise: integer("limit_paise").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("budgets_user_category_unique").on(table.userEmail, table.category)]);

export const profiles = sqliteTable("profiles", {
  userEmail: text("user_email").primaryKey(),
  displayName: text("display_name").notNull(),
  currency: text("currency").notNull().default("INR"),
  monthlyIncomeTargetPaise: integer("monthly_income_target_paise").notNull().default(12000000),
  savingsTarget: integer("savings_target").notNull().default(30),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
