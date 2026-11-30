ALTER TABLE `members` ADD `discovery_quota_started_at` text;--> statement-breakpoint
ALTER TABLE `members` ADD `discovery_quota_used` integer DEFAULT 0 NOT NULL;
