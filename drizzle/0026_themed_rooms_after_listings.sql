CREATE TABLE `member_rooms` (
	`member_id` text NOT NULL,
	`room` text NOT NULL,
	`consent_at` text NOT NULL,
	PRIMARY KEY(`member_id`, `room`),
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "member_room_choice" CHECK("member_rooms"."room" IN ('trans-trav','pompeurs'))
);
--> statement-breakpoint
CREATE INDEX `member_rooms_room` ON `member_rooms` (`room`,`member_id`);--> statement-breakpoint
ALTER TABLE `chills` ADD `listing_kind` text DEFAULT 'host' NOT NULL;