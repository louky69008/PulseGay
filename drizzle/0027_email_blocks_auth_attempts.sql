CREATE TABLE `email_blocks` (
	`author_id` text NOT NULL,
	`email_hash` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`author_id`, `email_hash`),
	FOREIGN KEY (`author_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `email_blocks_hash` ON `email_blocks` (`email_hash`);
--> statement-breakpoint
CREATE TABLE `auth_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_key` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_attempts_key_created` ON `auth_attempts` (`attempt_key`, `created_at`);
