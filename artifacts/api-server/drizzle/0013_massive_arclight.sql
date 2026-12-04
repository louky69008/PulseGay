CREATE TABLE `album_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`album_id` text NOT NULL,
	`image` blob NOT NULL,
	`content_type` text DEFAULT 'image/webp' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`album_id`) REFERENCES `private_albums`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `album_photos_album` ON `album_photos` (`album_id`);--> statement-breakpoint
CREATE TABLE `private_albums` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`granted_to` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`granted_to`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `album_per_pair` ON `private_albums` (`owner_id`,`granted_to`);