ALTER TABLE `members` ADD `details` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `subscription_tier` text DEFAULT 'free' NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `subscription_until` text;--> statement-breakpoint
ALTER TABLE `members` ADD `incognito` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `hide_online` integer DEFAULT 0 NOT NULL;