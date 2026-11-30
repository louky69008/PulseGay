ALTER TABLE `members` ADD `stripe_customer_id` text;
--> statement-breakpoint
CREATE TABLE `stripe_checkouts` (
	`session_id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`offer_id` text NOT NULL,
	`tier` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`currency` text DEFAULT 'eur' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` text NOT NULL,
	`completed_at` text,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `stripe_checkouts_member` ON `stripe_checkouts` (`member_id`,`created_at`);
