CREATE TABLE `voice_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`message_id` text,
	`match_message_id` text,
	`sender_id` text NOT NULL,
	`audio` blob NOT NULL,
	`content_type` text DEFAULT 'audio/webm' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`message_id`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`match_message_id`) REFERENCES `match_messages`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sender_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `voice_messages_message` ON `voice_messages` (`message_id`);--> statement-breakpoint
CREATE INDEX `voice_messages_match` ON `voice_messages` (`match_message_id`);