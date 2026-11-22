CREATE TABLE `profile_views` (
	`viewer_id` text NOT NULL,
	`viewed_id` text NOT NULL,
	`viewed_at` text NOT NULL,
	PRIMARY KEY(`viewer_id`, `viewed_id`),
	FOREIGN KEY (`viewer_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`viewed_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `profile_views_viewed` ON `profile_views` (`viewed_id`,`viewed_at`);