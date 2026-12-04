CREATE TABLE `member_phrases` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`phrase` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `member_phrases_member` ON `member_phrases` (`member_id`,`created_at`);