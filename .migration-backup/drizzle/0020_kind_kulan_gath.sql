CREATE TABLE `member_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`image` blob NOT NULL,
	`content_type` text DEFAULT 'image/webp' NOT NULL,
	`is_video` integer DEFAULT 0 NOT NULL,
	`order_idx` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `member_photos_member` ON `member_photos` (`member_id`,`order_idx`,`created_at`);