CREATE TABLE `advertisements` (
	`id` text PRIMARY KEY NOT NULL,
	`advertiser` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`destination` text NOT NULL,
	`image` blob,
	`active` integer DEFAULT 0 NOT NULL,
	`starts_at` text,
	`ends_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "advertisement_active" CHECK("advertisements"."active" IN (0,1))
);
