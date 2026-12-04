ALTER TABLE `members` ADD `email` text;--> statement-breakpoint
ALTER TABLE `members` ADD `password_hash` text;--> statement-breakpoint
CREATE UNIQUE INDEX `members_email_unique` ON `members` (`email`);