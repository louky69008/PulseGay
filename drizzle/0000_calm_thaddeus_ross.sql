CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`chill_id` text NOT NULL,
	`applicant_id` text NOT NULL,
	`note` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	`decided_at` text,
	FOREIGN KEY (`chill_id`) REFERENCES `chills`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`applicant_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "application_status" CHECK("applications"."status" IN ('pending','accepted','rejected'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `application_per_chill` ON `applications` (`chill_id`,`applicant_id`);--> statement-breakpoint
CREATE INDEX `application_candidate` ON `applications` (`applicant_id`);--> statement-breakpoint
CREATE TABLE `blocks` (
	`author_id` text NOT NULL,
	`target_id` text NOT NULL,
	PRIMARY KEY(`author_id`, `target_id`),
	FOREIGN KEY (`author_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `blocks_target` ON `blocks` (`target_id`);--> statement-breakpoint
CREATE TABLE `chills` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`category` text NOT NULL,
	`city` text NOT NULL,
	`district` text NOT NULL,
	`starts_at` text NOT NULL,
	`capacity` integer NOT NULL,
	`cancelled_at` text,
	FOREIGN KEY (`owner_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chill_capacity" CHECK("chills"."capacity" BETWEEN 1 AND 150)
);
--> statement-breakpoint
CREATE INDEX `chills_start` ON `chills` (`starts_at`);--> statement-breakpoint
CREATE INDEX `chills_owner` ON `chills` (`owner_id`);--> statement-breakpoint
CREATE TABLE `meeting_places` (
	`chill_id` text PRIMARY KEY NOT NULL,
	`address` text NOT NULL,
	FOREIGN KEY (`chill_id`) REFERENCES `chills`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`pseudo` text NOT NULL,
	`birthdate` text NOT NULL,
	`city` text NOT NULL,
	`bio` text NOT NULL,
	`consent_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_pseudo` ON `members` (lower("pseudo"));--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`application_id` text NOT NULL,
	`sender_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sender_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `chat_chronological` ON `messages` (`application_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`author_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_report_per_target` ON `reports` (`author_id`,`kind`,`target_id`);