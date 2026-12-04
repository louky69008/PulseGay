CREATE TABLE `likes` (
	`author_id` text NOT NULL,
	`target_id` text NOT NULL,
	PRIMARY KEY(`author_id`, `target_id`),
	FOREIGN KEY (`author_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `likes_target` ON `likes` (`target_id`);--> statement-breakpoint
CREATE TABLE `portraits` (
	`member_id` text PRIMARY KEY NOT NULL,
	`image` blob NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `members` ADD `joined_at` text;--> statement-breakpoint
ALTER TABLE `members` ADD `last_seen_at` text;