ALTER TABLE `chat_attachments` ADD `expires_at` text;--> statement-breakpoint
ALTER TABLE `match_messages` ADD `read_at` text;--> statement-breakpoint
ALTER TABLE `members` ADD `typing_at` text;