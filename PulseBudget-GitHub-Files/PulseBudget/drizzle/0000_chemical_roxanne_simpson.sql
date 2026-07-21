CREATE TABLE `budgets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_email` text NOT NULL,
	`category` text NOT NULL,
	`limit_paise` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `budgets_user_category_unique` ON `budgets` (`user_email`,`category`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_email` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`currency` text DEFAULT 'INR' NOT NULL,
	`monthly_income_target_paise` integer DEFAULT 12000000 NOT NULL,
	`savings_target` integer DEFAULT 30 NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_email` text NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`category` text NOT NULL,
	`date` text NOT NULL,
	`merchant` text NOT NULL,
	`account` text DEFAULT 'UPI' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`recurring` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `transactions_user_date_idx` ON `transactions` (`user_email`,`date`);--> statement-breakpoint
CREATE INDEX `transactions_user_category_idx` ON `transactions` (`user_email`,`category`);