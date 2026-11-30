CREATE TABLE `support_tickets` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`subject` text NOT NULL,
	`body` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`admin_note` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`author_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "support_ticket_status" CHECK("support_tickets"."status" IN ('open','in_progress','resolved','closed'))
);
--> statement-breakpoint
CREATE INDEX `support_tickets_status` ON `support_tickets` (`status`,`created_at`);
--> statement-breakpoint
CREATE INDEX `support_tickets_author` ON `support_tickets` (`author_id`,`created_at`);
